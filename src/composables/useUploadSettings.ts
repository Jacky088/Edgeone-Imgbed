import { ref, watchEffect } from 'vue'

/** 复制格式 */
export type CopyFormat = 'url' | 'markdown' | 'html' | 'bbcode'
/** 文件命名规则 */
export type NamingRule = 'original' | 'timestamp' | 'random'
/** 上传模式：仅压缩 WebP / 仅原图 / 双份共存（压缩 WebP + 原图） */
export type UploadMode = 'webp' | 'original' | 'both'

export interface UploadSettings {
  /** WebP 压缩质量，限制在 0.3 - 0.95 */
  quality: number
  /** 是否同时生成缩略图链接 */
  generateThumbnail: boolean
  /** 保持原图上传（兼容旧字段，与 uploadMode === 'original' 同步） */
  keepOriginal: boolean
  /** 上传模式：webp（仅压缩）| original（仅原图）| both（双份共存） */
  uploadMode: UploadMode
  /** 压缩尺寸上限（长边像素），0 = 不限制 */
  maxDimension: number
  /** 文件命名规则 */
  namingRule: NamingRule
  /** 默认复制格式 */
  defaultCopyFormat: CopyFormat
  /** 上传成功后自动复制 */
  autoCopy: boolean
  /** 图片列表每页条数 */
  pageSize: number
}

const STORAGE_KEY = 'upload_settings'

// 默认值：命名默认时间戳，避免同名文件相互覆盖
const DEFAULTS: UploadSettings = {
  quality: 0.7,
  generateThumbnail: true,
  keepOriginal: false,
  uploadMode: 'webp',
  maxDimension: 0,
  namingRule: 'timestamp',
  defaultCopyFormat: 'url',
  autoCopy: false,
  pageSize: 20,
}

export const PAGE_SIZE_OPTIONS = [10, 20, 50, 100]

function clampQuality(value: unknown): number {
  const n = Number(value)
  if (!Number.isFinite(n)) return DEFAULTS.quality
  return Math.min(0.95, Math.max(0.3, Math.round(n * 100) / 100))
}

function clampMaxDimension(value: unknown): number {
  const n = Number(value)
  if (!Number.isFinite(n) || n < 0) return DEFAULTS.maxDimension
  return Math.min(20000, Math.round(n))
}

function clampPageSize(value: unknown): number {
  const n = Number(value)
  return PAGE_SIZE_OPTIONS.includes(n) ? n : DEFAULTS.pageSize
}

function clampUploadMode(mode: unknown, keepOriginal: unknown): UploadMode {
  if (mode === 'webp' || mode === 'original' || mode === 'both') return mode
  return keepOriginal === true ? 'original' : DEFAULTS.uploadMode
}

function load(): UploadSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...DEFAULTS }
    const parsed = JSON.parse(raw) as Partial<UploadSettings>
    const uploadMode = clampUploadMode(parsed.uploadMode, parsed.keepOriginal)
    return {
      quality: clampQuality(parsed.quality),
      generateThumbnail: parsed.generateThumbnail !== false,
      keepOriginal: uploadMode === 'original',
      uploadMode,
      maxDimension: clampMaxDimension(parsed.maxDimension),
      namingRule: parsed.namingRule === 'original' || parsed.namingRule === 'random' ? parsed.namingRule : 'timestamp',
      defaultCopyFormat: parsed.defaultCopyFormat === 'markdown' || parsed.defaultCopyFormat === 'html' || parsed.defaultCopyFormat === 'bbcode' ? parsed.defaultCopyFormat : 'url',
      autoCopy: parsed.autoCopy === true,
      pageSize: clampPageSize(parsed.pageSize),
    }
  } catch {
    return { ...DEFAULTS }
  }
}

const settings = ref<UploadSettings>(load())

watchEffect(() => {
  // 保持兼容字段 keepOriginal 与 uploadMode 一致
  const expectedKeep = settings.value.uploadMode === 'original'
  if (settings.value.keepOriginal !== expectedKeep) {
    settings.value.keepOriginal = expectedKeep
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings.value))
})

export function useUploadSettings() {
  const resetSettings = () => {
    settings.value = { ...DEFAULTS }
  }
  return { settings, resetSettings }
}
