package expo.modules.yapfilters;

import android.graphics.Matrix;
import android.opengl.GLES11Ext;
import android.opengl.GLES20;
import android.os.Handler;
import android.os.Looper;

import java.nio.FloatBuffer;
import java.util.ArrayList;
import java.util.List;

import io.livekit.reactnative.webrtc.videoEffects.VideoFrameProcessor;
import livekit.org.webrtc.GlShader;
import livekit.org.webrtc.GlTextureFrameBuffer;
import livekit.org.webrtc.GlUtil;
import livekit.org.webrtc.RendererCommon;
import livekit.org.webrtc.SurfaceTextureHelper;
import livekit.org.webrtc.TextureBufferImpl;
import livekit.org.webrtc.VideoFrame;
import livekit.org.webrtc.YuvConverter;

/**
 * Filters each camera frame before WebRTC sends it, so viewers see what the host sees. One GL
 * pass on the camera texture: skin smoothing that keeps detail (eyes, lips, teeth, hair) sharp,
 * brightening, sharpening and a colour look. Settings at zero pass frames through untouched.
 * Runs on the camera's SurfaceTextureHelper thread, where its GL context is current.
 */
public class YapFilterProcessor implements VideoFrameProcessor {

  /** Beauty amounts 0..1 and a look name; replaced whole when JS changes them. */
  public static final class Settings {
    final float smooth, brighten, sharpen;
    final String look;

    public Settings(float smooth, float brighten, float sharpen, String look) {
      this.smooth = smooth;
      this.brighten = brighten;
      this.sharpen = sharpen;
      this.look = look == null ? "none" : look;
    }

    boolean isOff() {
      return smooth < 0.01f && brighten < 0.01f && sharpen < 0.01f && "none".equals(look);
    }
  }

  public static volatile Settings settings = new Settings(0, 0, 0, "none");

  private static final String VERTEX =
      "attribute vec4 in_pos;\n"
          + "attribute vec4 in_tc;\n"
          + "uniform mat4 tex_mat;\n"
          + "varying vec2 tc;\n"
          + "void main() {\n"
          + "  gl_Position = in_pos;\n"
          + "  tc = (tex_mat * in_tc).xy;\n"
          + "}\n";

  private static final String FRAGMENT_BODY =
      "#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n"
          + "varying vec2 tc;\n"
          + "uniform vec2 texel;\n"
          + "uniform float u_smooth;\n"
          + "uniform float u_radius;\n"
          + "uniform float u_brighten;\n"
          + "uniform float u_sharpen;\n"
          + "uniform mat3 u_look;\n"
          + "uniform vec3 u_bias;\n"
          + "uniform float u_sat;\n"
          + "uniform float u_contrast;\n"
          + "vec3 px(vec2 o) { return texture2D(tex, tc + o * texel).rgb; }\n"
          + "void main() {\n"
          + "  vec3 c = px(vec2(0.0));\n"
          + "  vec3 o = c;\n"
          + "  if (u_smooth > 0.0) {\n"
          + "    float r = u_radius;\n"
          + "    float h = r * 0.5;\n"
          + "    float d = r * 0.7071;\n"
          + "    vec3 b = c + px(vec2(r, 0.0)) + px(vec2(-r, 0.0)) + px(vec2(0.0, r)) + px(vec2(0.0, -r))\n"
          + "      + px(vec2(d, d)) + px(vec2(-d, d)) + px(vec2(d, -d)) + px(vec2(-d, -d))\n"
          + "      + px(vec2(h, h)) + px(vec2(-h, h)) + px(vec2(h, -h)) + px(vec2(-h, -h));\n"
          + "    b /= 13.0;\n"
          + "    vec3 diff = abs(c - b);\n"
          + "    float detail = clamp(max(diff.r, max(diff.g, diff.b)) * 14.0 - 0.1, 0.0, 1.0);\n"
          + "    vec3 soft = mix(c, b, 0.8 * u_smooth);\n"
          + "    o = mix(soft, c, detail);\n"
          + "  }\n"
          + "  if (u_sharpen > 0.0) {\n"
          + "    vec3 n = (px(vec2(1.5, 0.0)) + px(vec2(-1.5, 0.0)) + px(vec2(0.0, 1.5)) + px(vec2(0.0, -1.5))) * 0.25;\n"
          + "    o += (c - n) * 1.6 * u_sharpen;\n"
          + "  }\n"
          + "  if (u_brighten > 0.0) {\n"
          + "    o = clamp(o, 0.0, 1.0);\n"
          + "    o = mix(o, 1.0 - (1.0 - o) * (1.0 - o), 0.35 * u_brighten);\n"
          + "    o *= 1.0 + 0.25 * u_brighten;\n"
          + "  }\n"
          + "  o = u_look * o + u_bias;\n"
          + "  float l = dot(o, vec3(0.299, 0.587, 0.114));\n"
          + "  o = mix(vec3(l), o, u_sat);\n"
          + "  o = (o - 0.5) * u_contrast + 0.5;\n"
          + "  gl_FragColor = vec4(clamp(o, 0.0, 1.0), 1.0);\n"
          + "}\n";

  private static final FloatBuffer POSITIONS = GlUtil.createFloatBuffer(new float[] {-1f, -1f, 1f, -1f, -1f, 1f, 1f, 1f});
  private static final FloatBuffer COORDS = GlUtil.createFloatBuffer(new float[] {0f, 0f, 1f, 0f, 0f, 1f, 1f, 1f});

  /** A framebuffer the filtered picture is drawn into; busy until the frame using it is released. */
  private static final class Target {
    final GlTextureFrameBuffer fb = new GlTextureFrameBuffer(GLES20.GL_RGBA);
    volatile boolean busy;
  }

  private static final int MAX_TARGETS = 6;
  private final List<Target> targets = new ArrayList<>();
  private GlShader oesShader;
  private GlShader rgbShader;
  private YuvConverter yuvConverter;
  private boolean failed;

  @Override
  public VideoFrame process(VideoFrame frame, SurfaceTextureHelper helper) {
    Settings s = settings;
    VideoFrame.Buffer buffer = frame.getBuffer();
    if (s.isOff() || failed || helper == null || !(buffer instanceof VideoFrame.TextureBuffer)) return passThrough(frame);
    Handler handler = helper.getHandler();
    if (handler == null || Looper.myLooper() != handler.getLooper()) return passThrough(frame);

    try {
      VideoFrame.TextureBuffer in = (VideoFrame.TextureBuffer) buffer;
      int w = in.getWidth();
      int h = in.getHeight();
      Target target = freeTarget();
      if (target == null) return passThrough(frame);
      target.fb.setSize(w, h);

      boolean oes = in.getType() == VideoFrame.TextureBuffer.Type.OES;
      GlShader shader = shaderFor(oes);
      shader.useProgram();
      GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER, target.fb.getFrameBufferId());
      GLES20.glViewport(0, 0, w, h);
      GLES20.glActiveTexture(GLES20.GL_TEXTURE0);
      GLES20.glBindTexture(in.getType().getGlTarget(), in.getTextureId());
      GLES20.glUniform1i(shader.getUniformLocation("tex"), 0);
      GLES20.glUniformMatrix4fv(shader.getUniformLocation("tex_mat"), 1, false, RendererCommon.convertMatrixFromAndroidGraphicsMatrix(in.getTransformMatrix()), 0);
      setUniforms(shader, s, w, h);
      shader.setVertexAttribArray("in_pos", 2, POSITIONS);
      shader.setVertexAttribArray("in_tc", 2, COORDS);
      GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
      GLES20.glBindTexture(in.getType().getGlTarget(), 0);
      GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER, 0);
      // The encoder reads the texture from another (shared) GL context.
      GLES20.glFinish();
      GlUtil.checkNoGLES2Error("YapFilter draw");

      if (yuvConverter == null) yuvConverter = new YuvConverter();
      target.busy = true;
      final Target done = target;
      TextureBufferImpl out = new TextureBufferImpl(w, h, VideoFrame.TextureBuffer.Type.RGB, target.fb.getTextureId(), new Matrix(), handler, yuvConverter, () -> done.busy = false);
      return new VideoFrame(out, frame.getRotation(), frame.getTimestampNs());
    } catch (RuntimeException e) {
      // A GPU that can't run the filter: send the camera as it is from now on.
      failed = true;
      GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER, 0);
      return passThrough(frame);
    }
  }

  /** The caller releases the frame it passed in, so hand it back with a reference of our own. */
  private static VideoFrame passThrough(VideoFrame frame) {
    frame.retain();
    return frame;
  }

  private Target freeTarget() {
    for (Target t : targets) if (!t.busy) return t;
    if (targets.size() >= MAX_TARGETS) return null;
    Target t = new Target();
    targets.add(t);
    return t;
  }

  private GlShader shaderFor(boolean oes) {
    if (oes) {
      if (oesShader == null) oesShader = new GlShader(VERTEX, "#extension GL_OES_EGL_image_external : require\n" + FRAGMENT_BODY.replaceFirst("varying vec2 tc;\n", "varying vec2 tc;\nuniform samplerExternalOES tex;\n"));
      return oesShader;
    }
    if (rgbShader == null) rgbShader = new GlShader(VERTEX, FRAGMENT_BODY.replaceFirst("varying vec2 tc;\n", "varying vec2 tc;\nuniform sampler2D tex;\n"));
    return rgbShader;
  }

  private static void setUniforms(GlShader shader, Settings s, int w, int h) {
    float k = Math.max(Math.min(w, h) / 720f, 0.5f);
    GLES20.glUniform2f(shader.getUniformLocation("texel"), 1f / w, 1f / h);
    GLES20.glUniform1f(shader.getUniformLocation("u_smooth"), s.smooth);
    GLES20.glUniform1f(shader.getUniformLocation("u_radius"), (2.5f + 3f * s.smooth) * 1.6f * k);
    GLES20.glUniform1f(shader.getUniformLocation("u_brighten"), s.brighten);
    GLES20.glUniform1f(shader.getUniformLocation("u_sharpen"), s.sharpen);

    float[] m = {1, 0, 0, 0, 1, 0, 0, 0, 1};
    float[] bias = {0, 0, 0};
    float sat = 1f;
    float contrast = 1f;
    switch (s.look) {
      case "warm": m = diag(1.08f, 1.02f, 0.90f); bias = new float[] {0.02f, 0.01f, 0f}; break;
      case "cool": m = diag(0.93f, 1.0f, 1.08f); bias = new float[] {0f, 0.005f, 0.02f}; break;
      case "vivid": sat = 1.35f; contrast = 1.06f; break;
      case "film": m = diag(1.05f, 1.0f, 0.88f); bias = new float[] {0.04f, 0.03f, 0.03f}; sat = 0.85f; contrast = 0.9f; break;
      case "mono": m = new float[] {0.299f, 0.299f, 0.299f, 0.587f, 0.587f, 0.587f, 0.114f, 0.114f, 0.114f}; break;
      case "rose": m = diag(1.05f, 0.97f, 1.0f); bias = new float[] {0.025f, 0f, 0.012f}; sat = 1.1f; break;
      default: break;
    }
    GLES20.glUniformMatrix3fv(shader.getUniformLocation("u_look"), 1, false, m, 0);
    GLES20.glUniform3f(shader.getUniformLocation("u_bias"), bias[0], bias[1], bias[2]);
    GLES20.glUniform1f(shader.getUniformLocation("u_sat"), sat);
    GLES20.glUniform1f(shader.getUniformLocation("u_contrast"), contrast);
  }

  /** Column-major 3x3 that scales each channel. */
  private static float[] diag(float r, float g, float b) {
    return new float[] {r, 0, 0, 0, g, 0, 0, 0, b};
  }
}
