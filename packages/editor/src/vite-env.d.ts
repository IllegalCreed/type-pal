/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_PROJECT_ID?: string
}

// 选目录前，真实入口通过 file-system-access 检测浏览器支持。
interface Window {
  showDirectoryPicker(options?: {
    mode?: 'read' | 'readwrite'
    id?: string
    startIn?: FileSystemHandle | string
  }): Promise<FileSystemDirectoryHandle>
}
