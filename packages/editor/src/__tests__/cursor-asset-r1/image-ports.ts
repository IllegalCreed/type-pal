/**
 * 浏览器硬件端口（createImageBitmap 真实 PNG 解码 / Node Blob+crypto / DataTransfer）。
 * 复用素材测试端口，业务解码和提交走正式入口。
 */

export { installBrowserHardwarePorts } from '../bitmap-test-port.js'
export { dispatchDragEvent, MemoryDataTransfer } from '../drag-test-ports.js'
export { atlasColors, pngFileOf, pngRgba, solidAtlasPng, solidRgba } from '../png-fixtures.js'
