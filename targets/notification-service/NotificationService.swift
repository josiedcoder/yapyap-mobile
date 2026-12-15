import ImageIO
import Intents
import UIKit
import UserNotifications

/// Puts pictures on YapLive's pushes. The API (backend/src/lib/push.ts) sends:
/// - `avatar`: the person it's about. Shown round, where the app icon would be.
/// - `image`: a live's or event's cover. Shown as the thumbnail on the right.
/// - `from`: that person's id.
/// If a picture is missing or slow, the notification still shows, just without it.
class NotificationService: UNNotificationServiceExtension {
  private let lock = NSLock()
  private var contentHandler: ((UNNotificationContent) -> Void)?
  private var content: UNMutableNotificationContent?

  private lazy var session: URLSession = {
    let config = URLSessionConfiguration.ephemeral
    config.timeoutIntervalForRequest = 10
    config.timeoutIntervalForResource = 15
    return URLSession(configuration: config)
  }()

  override func didReceive(
    _ request: UNNotificationRequest,
    withContentHandler contentHandler: @escaping (UNNotificationContent) -> Void
  ) {
    guard let content = request.content.mutableCopy() as? UNMutableNotificationContent else {
      contentHandler(request.content)
      return
    }
    self.contentHandler = contentHandler
    self.content = content

    let info = request.content.userInfo
    let group = DispatchGroup()
    var avatar: URL?
    var cover: URL?

    if let url = Self.link(info["avatar"]) {
      group.enter()
      download(url, maxPixels: 240) { file in
        avatar = file
        group.leave()
      }
    }
    if let url = Self.link(info["image"]) {
      group.enter()
      download(url, maxPixels: 1024) { file in
        cover = file
        group.leave()
      }
    }

    group.notify(queue: .main) { [weak self] in
      guard let self else { return }
      if let cover { Self.attach(cover, to: content) }
      if let avatar {
        if let data = try? Data(contentsOf: avatar),
           let styled = Self.withAvatar(data, content: content, info: info) {
          self.finish(styled)
          return
        }
        // iOS refused the sender style: the photo goes on the right instead.
        if cover == nil { Self.attach(avatar, to: content) }
      }
      self.finish(content)
    }
  }

  /// iOS is about to give up waiting: show what we have.
  override func serviceExtensionTimeWillExpire() {
    if let content { finish(content) }
  }

  /// Hands the notification over, once.
  private func finish(_ content: UNNotificationContent) {
    lock.lock()
    let handler = contentHandler
    contentHandler = nil
    lock.unlock()
    handler?(content)
  }

  private static func attach(_ file: URL, to content: UNMutableNotificationContent) {
    if let attachment = try? UNNotificationAttachment(identifier: "image", url: file) {
      content.attachments = [attachment]
    }
  }

  private static func link(_ value: Any?) -> URL? {
    guard let text = value as? String, let url = URL(string: text), url.scheme == "https" else { return nil }
    return url
  }

  /// The system draws a sender's photo only for "communication" notifications, which are
  /// described with a message intent. iOS titles those with the sender's name, so the
  /// name given here is the push's own title ("🔴 Sade is live").
  private static func withAvatar(
    _ avatar: Data,
    content: UNMutableNotificationContent,
    info: [AnyHashable: Any]
  ) -> UNNotificationContent? {
    let id = info["from"] as? String ?? content.title
    let sender = INPerson(
      personHandle: INPersonHandle(value: id, type: .unknown),
      nameComponents: nil,
      displayName: content.title,
      image: INImage(imageData: avatar),
      contactIdentifier: nil,
      customIdentifier: id
    )
    let intent = INSendMessageIntent(
      recipients: nil,
      outgoingMessageType: .outgoingMessageText,
      content: content.body,
      speakableGroupName: nil,
      conversationIdentifier: content.threadIdentifier.isEmpty ? id : content.threadIdentifier,
      serviceName: nil,
      sender: sender,
      attachments: nil
    )
    // Only real chats are worth remembering as conversations.
    if info["category"] as? String == "messages" {
      let interaction = INInteraction(intent: intent, response: nil)
      interaction.direction = .incoming
      interaction.donate(completion: nil)
    }
    return try? content.updating(from: intent)
  }

  /// Downloads a picture and shrinks it to a small JPEG file. Extensions get very little
  /// memory, so the full-size picture is never decoded.
  private func download(_ url: URL, maxPixels: Int, completion: @escaping (URL?) -> Void) {
    session.downloadTask(with: url) { file, response, _ in
      guard let file, (response as? HTTPURLResponse)?.statusCode == 200 else {
        completion(nil)
        return
      }
      completion(Self.shrink(file, maxPixels: maxPixels))
    }.resume()
  }

  private static func shrink(_ file: URL, maxPixels: Int) -> URL? {
    let options: [CFString: Any] = [
      kCGImageSourceCreateThumbnailFromImageAlways: true,
      kCGImageSourceCreateThumbnailWithTransform: true,
      kCGImageSourceThumbnailMaxPixelSize: maxPixels,
    ]
    guard
      let source = CGImageSourceCreateWithURL(file as CFURL, [kCGImageSourceShouldCache: false] as CFDictionary),
      let image = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary),
      let jpeg = UIImage(cgImage: image).jpegData(compressionQuality: 0.85)
    else { return nil }
    let out = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString + ".jpg")
    do {
      try jpeg.write(to: out)
      return out
    } catch {
      return nil
    }
  }
}
