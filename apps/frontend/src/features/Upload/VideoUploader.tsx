import { useState, useRef, useEffect } from "react";
import { Upload, Button, Progress, message } from "antd";//message会在主页面提醒
import { InboxOutlined } from "@ant-design/icons";
import type { UploadProps, UploadFile, RcFile } from "antd/es/upload/interface";
import { api } from "../../lib/http";
import type { AxiosProgressEvent } from "axios";

const { Dragger } = Upload;

const ACCEPT = "video/mp4,video/quicktime,video/x-msvideo,video/webm";
const MAX_SIZE_MB = 200;

interface VideoUploaderProps {
  onChange?: (url: string) => void;          // 成功回传 URL，删除回传空串
  onUploadingChange?: (uploading: boolean) => void; // 上报状态给父组件
  maxCount?: number;
}

interface UploadResponse {
  url: string;
}

export function VideoUploader({
  onChange,
  onUploadingChange,
  maxCount = 1,
}: VideoUploaderProps) {
  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const [previewUrl, setPreviewUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [percent, setPercent] = useState(0);  //进度state

  const previewUrlRef = useRef("");
  const abortRef = useRef<AbortController | null>(null);

  /** 上报 uploading 给父组件 */
  useEffect(() => {
    onUploadingChange?.(uploading);
  }, [uploading, onUploadingChange]);

  /** 卸载时释放资源 */
  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      abortRef.current?.abort();
    };
  }, []);

  /** 清空一切 */
  const reset = () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = "";
    setPreviewUrl("");
    setFileList([]);
    setPercent(0);
  };

  /** 上传前校验 */
  const beforeUpload: UploadProps["beforeUpload"] = (file) => {
    if (!file.type.startsWith("video/")) {
      message.error("只能上传视频文件");
      return Upload.LIST_IGNORE;
    }
    if (file.size / 1024 / 1024 > MAX_SIZE_MB) {
      message.error(`视频不能超过 ${MAX_SIZE_MB}MB`);
      return Upload.LIST_IGNORE;
    }

    setFileList([file]);
    setPercent(0);

    //选完立刻出预览
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    const url = URL.createObjectURL(file);
    previewUrlRef.current = url;
    setPreviewUrl(url);
    return false; // 阻止自动上传
  };

  /** 手动上传：按钮触发 */
  const startUpload = async () => {
    const item = fileList[0];
    const origin = item?.originFileObj || item;
    if (!origin) return;

    const formData = new FormData();
    formData.append("file", origin as RcFile);

    abortRef.current = new AbortController();
    setUploading(true);
    setPercent(0);
    setFileList((p) => p.map((f) => ({ ...f, status: "uploading" }))); 

    try {
      const res = await api.post<UploadResponse>("/video/upload", formData, {
        signal: abortRef.current.signal,                               
        onUploadProgress: (e: AxiosProgressEvent) => {
          if (!e.total) return;
          setPercent(Math.round((e.loaded / e.total) * 100));         
        },
      });

      const url = res.data?.url ?? (res as unknown as { url: string }).url; //兼容拦截器解包
      setPercent(100);
      setFileList((p) => p.map((f) => ({ ...f, status: "done", url })));
      message.success("上传成功");
      onChange?.(url); 
    } catch (err) {
      if (err instanceof Error && err.name === "CanceledError") {
        message.warning("已取消上传");  //用户主动取消
        reset();
      } else {
        setFileList((p) => p.map((f) => ({ ...f, status: "error" })));
        message.error("上传失败，请重试");
      }
    } finally {
      setUploading(false);
      abortRef.current = null;
    }
  };

  /** 取消上传 */
  const cancelUpload = () => abortRef.current?.abort();                 // ★ 改动⑦：新增

  /** 列表变化：只同步 antd 自己发起的改动（主要是删除） */
  const handleChange: UploadProps["onChange"] = (info) => {
    setFileList(info.fileList.slice(-maxCount));
  };

  /** 点击预览图标：重新生成预览 */
  const handlePreview: UploadProps["onPreview"] = (file) => {
    const origin = (file.originFileObj || file) as RcFile;
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    const url = URL.createObjectURL(origin);
    previewUrlRef.current = url;
    setPreviewUrl(url);
  };

  /** 删除 */
  const handleRemove: UploadProps["onRemove"] = () => {
    if (uploading) {
      message.warning("正在上传，请先取消");
      return false;
    }
    onChange?.("");
    reset();
    return true;
  };

  const hasFile = fileList.length > 0;
  const isDone = fileList[0]?.status === "done";

  return (
    <div className="flex w-full flex-col gap-4">
      <Dragger
        name="file"
        accept={ACCEPT}
        fileList={fileList}
        beforeUpload={beforeUpload}
        onChange={handleChange}
        onRemove={handleRemove}
        onPreview={handlePreview}
        showUploadList={{ showPreviewIcon: true, showRemoveIcon: true }}
        disabled={uploading} //传中锁拖拽区
        multiple={false}
      >
        <p className="ant-upload-drag-icon">
          <InboxOutlined className="text-4xl text-gray-400" />
        </p>
        <p className="text-base text-gray-700">点击或拖拽视频到此区域上传</p>
        <p className="text-sm text-gray-400">
          支持 mp4 / mov / avi / webm，单个不超过 {MAX_SIZE_MB}MB
        </p>
      </Dragger>

      {/*独立的进度条 */}
      {uploading && <Progress percent={percent} status="active" />}

      {previewUrl && (
        <video src={previewUrl} controls className="w-full max-w-120 rounded-lg" />
      )}

      {/* 按钮区 */}
      <div className="flex justify-end gap-2">
        {!uploading && hasFile && !isDone && (
          <>
            <Button onClick={reset}>重选</Button>
            <Button type="primary" onClick={startUpload}>开始上传</Button>
          </>
        )}
        {uploading && (
          <Button danger onClick={cancelUpload}>取消上传</Button>
        )}
        {isDone && <Button onClick={reset}>再传一个</Button>}
      </div>
    </div>
  );
}