/**
 * Keeps the Android build inside the build machine's memory (16 GB on EAS). Since Skia came
 * in (1.1.0), Gradle, a separate Kotlin daemon and parallel C++ compiles together ran out of
 * room and the system killed the Gradle daemon mid-build ("Gradle build daemon disappeared").
 * Two ABIs, fewer workers at once and Kotlin compiled inside Gradle keep it within bounds. (EAS sets the
 * heap itself, 4 GB, through GRADLE_OPTS, so it isn't set here.)
 */
const { withGradleProperties } = require('expo/config-plugins');

const PROPS = {
  // Phones only: x86 builds are for emulators (and a few Chromebooks), and each one more
  // ABI is another full C++ compile of Skia. With all four the build ran past EAS's 45 minutes.
  reactNativeArchitectures: 'armeabi-v7a,arm64-v8a',
  'org.gradle.workers.max': '3',
  'kotlin.compiler.execution.strategy': 'in-process',
};

module.exports = function withAndroidBuildMemory(config) {
  return withGradleProperties(config, (cfg) => {
    for (const [key, value] of Object.entries(PROPS)) {
      const item = cfg.modResults.find((p) => p.type === 'property' && p.key === key);
      if (item) item.value = value;
      else cfg.modResults.push({ type: 'property', key, value });
    }
    return cfg;
  });
};
