const title = "拼拼地图册｜一起拼地图、集邮戳";
const chatCard = "assets/share/chat-card.png";
const momentsPreview = "assets/share/moments-preview.png";

module.exports = function registerSharing(wx) {
  let chatPath = chatCard;
  let momentsPath = momentsPreview;
  // WeChat requests the card when the player selects a destination from its native menu.
  wx.onShareAppMessage?.(() => ({ title, imageUrl: chatPath, toCurrentGroup: false }));
  const menus = ["shareAppMessage"];
  if (typeof wx.onShareTimeline === "function") {
    // Moments is initiated by WeChat's capsule menu. Its preview has its own artwork.
    wx.onShareTimeline(() => ({ title, imageUrl: chatPath, imagePreviewUrl: momentsPath }));
    menus.push("shareTimeline");
  }
  if (typeof wx.showShareMenu === "function") {
    // Use the default chat menu when the client rejects the requested Moments entry.
    const keepChatMenu = () => wx.showShareMenu({ fail() {} });
    if (menus.length > 1) wx.showShareMenu({ menus, fail: keepChatMenu });
    else keepChatMenu();
  }

  function loadImage(path, onLoad) {
    if (typeof wx.createImage !== "function") return;
    const image = wx.createImage();
    image.onload = () => onLoad(image);
    image.src = path;
  }

  function nativeImagePath(image, packagedPath) {
    // The canvas can read package-relative paths. The native share sheet also needs a file it can resolve.
    try {
      const canvas = wx.createCanvas();
      canvas.width = image.width;
      canvas.height = image.height;
      canvas.getContext("2d").drawImage(image, 0, 0);
      return canvas.toTempFilePathSync({ fileType: "png", destWidth: image.width, destHeight: image.height }) || packagedPath;
    } catch (error) {
      return packagedPath;
    }
  }

  // Prepare the packaged covers before the menu is used so native sharing works offline.
  loadImage(chatCard, image => { chatPath = nativeImagePath(image, chatCard); });
  if (menus.length > 1) loadImage(momentsPreview, image => { momentsPath = nativeImagePath(image, momentsPreview); });
};
