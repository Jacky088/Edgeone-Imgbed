<script setup lang="ts">
import { ref, computed } from 'vue'
// qrcode 体积较大，改为 toggleQr 内动态 import，首屏主包不再包含
import { buildFormats, type UploadResult, type LinkFormatKey } from '@/utils/formatLinks'
import { extractExtLabel } from '@/utils/format'
import { copyTextFallback } from '@/utils/clipboard'
import { Link2, Code2, Braces, Hash, Copy, Check, ChevronDown, Image as ImageIcon, Server, QrCode } from 'lucide-vue-next'
import { toast } from 'vue-sonner'

const props = defineProps<{ info: UploadResult }>()

// 链接以外的格式默认收起，批量上传时避免整页卡片过长
const showMore = ref(false)

// 嵌入哪种 URL：主图（WebP/直传） / 原图（双份共存时） / 缩略图
const baseUrl = ref<'cdn' | 'original' | 'thumb'>('cdn')

const activeFormatLabel = computed(() => {
  if (baseUrl.value === 'original' && props.info.originalUrl) {
    return extractExtLabel(props.info.originalUrl) || '原图'
  }
  if (baseUrl.value === 'thumb' && props.info.thumbnailUrl) {
    return extractExtLabel(props.info.thumbnailUrl) || 'WEBP'
  }
  return ((props.info.type || '').split('/')[1] || extractExtLabel(props.info.url) || 'WEBP').toUpperCase()
})

const formats = computed(() => {
  const base =
    baseUrl.value === 'thumb' && props.info.thumbnailUrl
      ? props.info.thumbnailUrl
      : baseUrl.value === 'original' && props.info.originalUrl
        ? props.info.originalUrl
        : props.info.url
  return buildFormats(props.info, base)
})

// 当前刚复制成功的格式 key，用于绿色"已复制"反馈
const justCopied = ref<LinkFormatKey | null>(null)
let copyTimer: ReturnType<typeof setTimeout> | null = null

const formatIcons: Record<LinkFormatKey, any> = {
  url: Link2,
  html: Code2,
  markdown: Braces,
  bbcode: Hash,
}

const copyToClipboard = async (key: LinkFormatKey, text: string) => {
  if (await copyTextFallback(text)) {
    justCopied.value = key
    toast.success('已复制到剪贴板')
    if (copyTimer) clearTimeout(copyTimer)
    copyTimer = setTimeout(() => {
      justCopied.value = null
    }, 1500)
  } else {
    toast.error('复制失败，请尝试手动选中复制')
  }
}

// 预览图回退链：thumbnailUrl → url → urlOriginal
const previewSrc = computed(() => props.info.thumbnailUrl || props.info.url)

const onPreviewError = (e: Event) => {
  const img = e.target as HTMLImageElement
  // img.src 恒为浏览器解析后的绝对 URL：相对路径（BASE_IMG_URL 缺失）下必须归一后再比较，否则回退链失效
  const abs = (u?: string) => {
    try {
      return new URL(u || '', location.href).href
    } catch {
      return u || ''
    }
  }
  if (abs(props.info.thumbnailUrl) === img.src && props.info.url) {
    img.src = props.info.url
  } else if (abs(props.info.url) === img.src && props.info.urlOriginal) {
    img.src = props.info.urlOriginal || ''
  }
}

// 二维码分享：按需生成，弹层展示
const qrDataUrl = ref('')
const showQr = ref(false)

const toggleQr = async () => {
  if (showQr.value) {
    showQr.value = false
    return
  }
  try {
    const { default: QRCode } = await import('qrcode')
    qrDataUrl.value = await QRCode.toDataURL(props.info.url, {
      width: 220,
      margin: 2,
      color: { dark: '#111827', light: '#ffffff' },
    })
    showQr.value = true
  } catch (err) {
    console.error(err)
    toast.error('二维码生成失败')
  }
}
</script>

<template>
  <div class="card overflow-hidden">
    <!-- 卡片头部 -->
    <div class="flex items-center gap-3 border-b border-gray-100 bg-gray-50/60 px-5 py-4 sm:px-6 dark:border-gray-800 dark:bg-gray-800/40">
      <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white shadow-sm">
        <Check class="h-4.5 w-4.5" :stroke-width="3" />
      </div>
      <div class="min-w-0 flex-1">
        <h3 class="text-lg font-bold text-gray-900 dark:text-white">上传成功</h3>
        <p class="truncate text-xs text-gray-500 dark:text-gray-400" :title="info.name">{{ info.name || '图片已处理并上传至云端' }}</p>
      </div>
      <span class="shrink-0 rounded bg-gray-100 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-gray-600 dark:bg-gray-800 dark:text-gray-300">
        {{ activeFormatLabel }}
      </span>
      <span v-if="info.compressionRatio != null" class="shrink-0 rounded-full bg-green-50 px-2.5 py-1 text-[11px] font-bold text-green-600 dark:bg-green-900/30 dark:text-green-400">
        压缩 {{ info.compressionRatio.toFixed(0) }}%
      </span>
      <button
        @click="toggleQr"
        class="flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-gray-100 px-3 text-[11px] font-bold text-gray-600 transition-colors hover:bg-indigo-50 hover:text-indigo-600 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-indigo-900/30 dark:hover:text-indigo-300"
        title="生成二维码，手机扫码取图"
      >
        <QrCode class="h-3.5 w-3.5" />
        二维码
      </button>
    </div>

    <div class="grid grid-cols-1 gap-5 p-4 sm:p-6 lg:grid-cols-12">
      <!-- 左：预览图 -->
      <div class="flex flex-col items-center justify-center gap-4 lg:col-span-4 lg:border-r lg:border-gray-100 lg:pr-6 dark:lg:border-gray-800">
        <div class="group relative aspect-[4/3] w-full max-w-[280px]">
          <div class="relative h-full overflow-hidden rounded-xl bg-gray-100 ring-1 ring-gray-200/60 transition-transform duration-300 group-hover:scale-[1.02] dark:bg-gray-800 dark:ring-gray-700/60">
            <img
              :src="previewSrc"
              class="h-full w-full object-cover"
              alt="Uploaded Preview"
              @error="onPreviewError"
            />
            <div class="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
              <a :href="info.originalUrl || info.url" target="_blank" class="translate-y-2 transition-all duration-300 group-hover:translate-y-0">
                <div class="flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold text-gray-900 shadow-lg transition-transform hover:scale-105">
                  <ImageIcon class="h-3.5 w-3.5" />
                  查看原图
                </div>
              </a>
            </div>
          </div>
        </div>

        <!-- 链接基准切换：主图（WebP）/ 原图（双份共存） / 缩略图 -->
        <div v-if="info.thumbnailUrl || info.originalUrl" class="inline-flex items-center gap-1 rounded-full bg-gray-100 p-1 text-xs font-medium text-gray-500 dark:bg-gray-800 dark:text-gray-400">
          <button
            :class="baseUrl === 'cdn' ? 'bg-white text-indigo-600 shadow-sm dark:bg-gray-700 dark:text-indigo-300' : 'hover:text-gray-700 dark:hover:text-gray-200'"
            class="rounded-full px-3 py-1 transition-all"
            @click="baseUrl = 'cdn'"
          >{{ info.originalUrl || info.type === 'image/webp' ? 'WebP' : '原图' }}</button>
          <button
            v-if="info.originalUrl"
            :class="baseUrl === 'original' ? 'bg-white text-indigo-600 shadow-sm dark:bg-gray-700 dark:text-indigo-300' : 'hover:text-gray-700 dark:hover:text-gray-200'"
            class="rounded-full px-3 py-1 transition-all"
            @click="baseUrl = 'original'"
          >原图</button>
          <button
            v-if="info.thumbnailUrl"
            :class="baseUrl === 'thumb' ? 'bg-white text-indigo-600 shadow-sm dark:bg-gray-700 dark:text-indigo-300' : 'hover:text-gray-700 dark:hover:text-gray-200'"
            class="rounded-full px-3 py-1 transition-all"
            @click="baseUrl = 'thumb'"
          >缩略图</button>
        </div>
        <p class="text-xs font-medium text-gray-400 dark:text-gray-500">选择要嵌入的链接基准</p>

        <!-- 二维码弹层：手机扫码直接取图 -->
        <Transition
          enter-active-class="transition duration-200 ease-out"
          enter-from-class="opacity-0 scale-95"
          enter-to-class="opacity-100 scale-100"
        >
          <div v-if="showQr && qrDataUrl" class="flex flex-col items-center gap-2 rounded-2xl bg-white p-4 shadow-xl ring-1 ring-gray-900/5 dark:bg-gray-800 dark:ring-white/10">
            <img :src="qrDataUrl" alt="链接二维码" class="h-[180px] w-[180px] rounded-lg" />
            <p class="max-w-[200px] truncate text-[11px] text-gray-400 dark:text-gray-500" :title="info.url">{{ info.url }}</p>
            <p class="text-xs font-semibold text-gray-500 dark:text-gray-400">手机扫码直接取图</p>
          </div>
        </Transition>
      </div>

      <!-- 右：四格式块 -->
      <div class="flex flex-col gap-3 lg:col-span-8">
        <div
          v-for="f in formats"
          v-show="f.key === 'url' || showMore"
          :key="f.key"
          class="group rounded-xl ring-1 ring-gray-200 transition-all hover:ring-indigo-300 hover:shadow-md dark:ring-gray-800 dark:hover:ring-indigo-700"
        >
          <div class="flex items-center justify-between gap-3 px-4 py-2">
            <div class="flex items-center gap-2">
              <component
                :is="formatIcons[f.key]"
                class="h-4 w-4 text-indigo-600 dark:text-indigo-400"
              />
              <span class="text-sm font-bold text-gray-900 dark:text-white">{{ f.label }}</span>
              <span class="text-xs text-gray-400 dark:text-gray-500">{{ f.hint }}</span>
            </div>
            <button
              @click="copyToClipboard(f.key, f.value)"
              class="flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-all"
              :class="justCopied === f.key
                ? 'bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400'
                : 'bg-gray-100 text-gray-600 hover:bg-indigo-50 hover:text-indigo-600 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-indigo-900/30 dark:hover:text-indigo-300'"
            >
              <Check v-if="justCopied === f.key" class="h-3.5 w-3.5" />
              <Copy v-else class="h-3.5 w-3.5" />
              {{ justCopied === f.key ? '已复制' : '复制' }}
            </button>
          </div>
          <div class="mx-4 mb-3 overflow-x-auto rounded-lg bg-gray-50 px-4 py-3 dark:bg-gray-900/50">
            <pre class="whitespace-pre-wrap break-all font-mono text-xs leading-relaxed text-gray-700 dark:text-gray-300">{{ f.value }}</pre>
          </div>
        </div>

        <!-- 次要格式展开 / 收起 -->
        <button
          v-if="formats.length > 1"
          @click="showMore = !showMore"
          class="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-gray-200 py-2 text-xs font-semibold text-gray-500 transition-colors hover:border-indigo-300 hover:text-indigo-600 dark:border-gray-700 dark:text-gray-400 dark:hover:border-indigo-700 dark:hover:text-indigo-400"
        >
          <ChevronDown class="h-3.5 w-3.5 transition-transform duration-200" :class="showMore ? 'rotate-180' : ''" />
          {{ showMore ? '收起格式' : '更多格式（HTML / Markdown / BBCode）' }}
        </button>

        <!-- 源站直连（备用） -->
        <div v-if="info.urlOriginal || info.thumbnailOriginalUrl" class="space-y-3 rounded-xl bg-gray-50/50 p-4 dark:bg-gray-900/30">
          <h4 class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
            <Server class="h-3.5 w-3.5 text-gray-400" />
            源站直连 (备用)
          </h4>

          <div
            v-if="info.urlOriginal"
            @click="copyToClipboard('url', info.urlOriginal!)"
            class="group flex min-h-[2.75rem] cursor-pointer items-center justify-between gap-3 rounded-lg border border-gray-200/60 bg-white/50 px-4 py-2.5 text-xs text-gray-600 transition-all hover:border-gray-300 hover:bg-white hover:text-gray-900 hover:shadow-sm dark:border-gray-700/50 dark:bg-gray-800/30 dark:text-gray-400 dark:hover:border-gray-600 dark:hover:bg-gray-800 dark:hover:text-gray-200"
          >
            <span class="truncate font-mono">{{ info.urlOriginal }}</span>
            <Copy class="h-3.5 w-3.5 flex-shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
          </div>

          <div
            v-if="info.thumbnailOriginalUrl"
            @click="copyToClipboard('url', info.thumbnailOriginalUrl!)"
            class="group flex min-h-[2.75rem] cursor-pointer items-center justify-between gap-3 rounded-lg border border-gray-200/60 bg-white/50 px-4 py-2.5 text-xs text-gray-600 transition-all hover:border-gray-300 hover:bg-white hover:text-gray-900 hover:shadow-sm dark:border-gray-700/50 dark:bg-gray-800/30 dark:text-gray-400 dark:hover:border-gray-600 dark:hover:bg-gray-800 dark:hover:text-gray-200"
          >
            <span class="truncate font-mono">{{ info.thumbnailOriginalUrl }}</span>
            <Copy class="h-3.5 w-3.5 flex-shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
