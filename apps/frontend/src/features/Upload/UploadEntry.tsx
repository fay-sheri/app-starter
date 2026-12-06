import { usePopupWindow } from "@jielga/react-popup-window";
import { Button } from "antd";
import { VideoUploader } from "./VideoUploader";

export function UploadEntry() {
  const { open, focus, isOpen, isBlocked, Popup } = usePopupWindow({
    title: "上传视频",
    features: { width: 720, height: 560, popup: true },
    copyStyles: true, // 默认就是 true，同步 link/style/root class
    onBlocked: () => console.warn("被浏览器拦截"),
  });

  return (
    <>
      {isOpen ? (
        <div className="flex items-center gap-2 text-sm text-gray-500">
          <span>上传窗口已打开</span>
          <Button size="small" onClick={focus}>
            聚焦窗口
          </Button>
        </div>
      ) : (
        <Button type="primary" onClick={open} disabled={isBlocked}>
          上传视频
        </Button>
      )}

      <Popup>
        <VideoUploader/>
      </Popup>
    </>
  );
}
