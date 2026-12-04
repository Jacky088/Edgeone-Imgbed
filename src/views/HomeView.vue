<script setup lang="ts">
import { computed } from 'vue'
import { CloudUpload } from 'lucide-vue-next'
import AppShell from '@/components/layout/AppShell.vue'
import FileUploader from '@/components/public/FileUploader.vue'
import ResultCard from '@/components/ResultCard.vue'
import { ref, nextTick, onMounted } from 'vue'
import { toast } from 'vue-sonner'
import {
  Link2,
  Braces,
  Code2,
  Hash,
  Trash2,
  LayoutGrid,
  List,
  RefreshCw,
  SlidersHorizontal,
  Search,
  X,
  Cloud,
  HardDrive,
  Archive,
  CalendarCheck,
  TriangleAlert,
  ArrowRight,
  Copy,
  FileCode2,
  ZoomIn,
  Check,
} from 'lucide-vue-next'
import ImageLightboxModal, { type LightboxImage } from '@/components/ImageLightboxModal.vue'
import { useRouter } from 'vue-router'
import axios from '@/utils/axios'
import { buildFormats, type UploadResult, type LinkFormatKey } from '@/utils/formatLinks'
import { copyTextFallback } from '@/utils/clipboard'
import { formatCompactSize, formatCompactCount, formatRecentTime, formatTypeBadge } from '@/utils/format'
import { useBucket } from '@/composables/useBucket'
import { useGlobalStats } from '@/composables/useGlobalStats'
import { useStorageUsage } from '@/composables/useStorageUsage'
import { useUploadSettings } from '@/composables/useUploadSettings'
import { flushPendingRecords } from '@/utils/pendingRecords'

const { fetchBucket, effectiveId, storages } = useBucket()
// 首页 recent=4 与侧栏统计共用同一次请求（fetchRecentWithStats 内部去重合并）
const { stats: globalStats, fetchRecentWithStats } = useGlobalStats()
// CNB 官方实测（与侧栏存储卡主块同源同口径）
const { data: usageData } = useStorageUsage()

// 当前上传目标的展示统计：CNB 优先官方实测（与侧栏同源；images 不可读回退组织用量，再回退记录累计），
// S3 桶用记录聚合——保证首页统计卡与侧栏存储卡数字一致。
// CNB 配额同源取官方组织额度（object/git quota 之和，与侧栏一致），非 CNB 用桶配置配额（不设 = ♾️）
const activeBucketStats = computed(() => {
  const bs = globalStats.value?.byStorage
  const recordStats = bs?.[effectiveId.value] ?? { count: 0, size: 0 }
  if (effectiveId.value === 'cnb') {
    // CNB：张数用记录口径（与图片列表一致；实测清单含缩略图且 UUID 命名无法区分），
    // 占用优先官方实测（含缩略图与 PicGo 上传，更准）
    const images = usageData.value?.cnb?.images
    if (images) return { count: recordStats.count, size: images.usedBytes }
    const obj = usageData.value?.cnb?.object
    if (obj) return { count: recordStats.count, size: obj.usedBytes }
  }
  return recordStats
})
const activeBucketLabel = computed(() =>
  effectiveId.value === 'cnb'
    ? 'CNB 存储'
    : storages.value.find((s) => s.id === effectiveId.value)?.label || '当前存储桶',
)
const activeQuotaBytes = computed(() => {
  if (effectiveId.value === 'cnb') {
    // 与侧栏 quotaBytes 同规则：组织对象存储 + git 额度（quota 为 null 时侧栏显示"未知"，此处显示 ♾️）
    const cnb = usageData.value?.cnb
    if (cnb?.available) {
      const total = (cnb.object?.quotaBytes ?? 0) + (cnb.git?.quotaBytes ?? 0)
      return total > 0 ? total : null
    }
    return null
  }
  return storages.value.find((s) => s.id === effectiveId.value)?.quotaBytes ?? null
})
const activeUsagePct = computed(() =>
  activeQuotaBytes.value
    ? Math.round(((activeBucketStats.value?.size ?? 0) / activeQuotaBytes.value) * 100)
    : 0,
)
const overQuota = computed(
  () => !!activeQuotaBytes.value && (activeBucketStats.value?.size ?? 0) >= activeQuotaBytes.value,
)

const router = useRouter()

// 上传压缩参数：从设置页读取（localStorage 持久化），仍是原 WebP 压缩管线
const { settings } = useUploadSettings()

// ---------- 顶部统计：首页挂载时拉一次 ?stats=1，统计卡 + 最近上传 + 侧栏存储卡共用 ----------
interface HomeStats {
  count: number
  totalSize: number
  trashed: number
  todayCount?: number
}
interface RecentItem {
  id: string
  name: string
  url: string
  originalUrl?: string
  thumbnailUrl?: string
  size: number
  type: string
  createdAt: number
  /** 乐观插入：上传成功瞬间先显示，服务端返回后替换（避免整轮请求延迟） */
  _optimistic?: boolean
}
const stats = ref<HomeStats | null>(null)
const recent = ref<RecentItem[]>([])
const loadingStats = ref(true)

const statCards = computed(() => [
  {
    label: '已上传图片',
    sub: `${activeBucketLabel.value} · ${effectiveId.value === 'cnb' ? '实测' : '累计（含回收站）'}`,
    value: activeBucketStats.value ? formatCompactCount(activeBucketStats.value.count) : '—',
    icon: Cloud,
    tint: 'bg-indigo-50 text-indigo-500 dark:bg-indigo-500/15 dark:text-indigo-300',
    valueClass: '',
  },
  {
    label: '存储空间',
    sub: `${activeBucketLabel.value} · 已使用${activeQuotaBytes.value ? `，配额 ${formatCompactSize(activeQuotaBytes.value)}` : '，未设配额'}`,
    value: activeBucketStats.value
      ? `${formatCompactSize(activeBucketStats.value.size)}${activeQuotaBytes.value ? ` / ${formatCompactSize(activeQuotaBytes.value)}` : ' ♾️'}`
      : '—',
    icon: HardDrive,
    tint: 'bg-sky-50 text-sky-500 dark:bg-sky-500/15 dark:text-sky-300',
    valueClass:
      activeUsagePct.value >= 90
        ? 'text-red-500 dark:text-red-400'
        : activeUsagePct.value >= 80
          ? 'text-amber-600 dark:text-amber-400'
          : '',
  },
  {
    label: '今日新增',
    sub: '图片',
    value: stats.value ? formatCompactCount(stats.value.todayCount ?? 0) : '—',
    icon: CalendarCheck,
    tint: 'bg-violet-50 text-violet-500 dark:bg-violet-500/15 dark:text-violet-300',
  },
  {
    label: '回收站',
    sub: '暂存',
    value: stats.value ? formatCompactCount(stats.value.trashed) : '—',
    icon: Archive,
    tint: 'bg-amber-50 text-amber-500 dark:bg-amber-500/15 dark:text-amber-300',
  },
])

const fetchHome = async (quiet = false) => {
  if (!quiet) loadingStats.value = true
  fetchBucket()
  try {
    // recent=4 + stats 一次请求拿全（与 AppShell 侧栏统计去重合并）
    const records = (await fetchRecentWithStats(4)) as RecentItem[] | null
    stats.value = globalStats.value
    if (records === null) return
    // 乐观插入的行（_optimistic）以服务端返回为准：同 id 替换，其余保留
    if (records.length > 0) {
      const serverIds = new Set(records.map((r) => r.id))
      const pending = recent.value.filter((r) => r._optimistic && !serverIds.has(r.id))
      recent.value = [...pending, ...records]
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 4)
    } else if (stats.value && stats.value.count === 0) {
      // 服务端确认无记录时才清空乐观行
      recent.value = []
    }
  } catch {
    // 统计失败不打扰主流程，卡片显示占位
  } finally {
    if (!quiet) loadingStats.value = false
  }
}

onMounted(async () => {
  fetchHome()
  // 上传成功但 KV 写记录失败的历史遗留：静默补写，成功后刷新首页数据
  // （此前只在 /admin 挂载时补写，只传图不开后台的用户队列会一直攒着）
  try {
    const flushed = await flushPendingRecords()
    if (flushed > 0) {
      toast.success(`已补写 ${flushed} 条之前保存失败的记录`)
      fetchHome(true)
    }
  } catch {
    // 补写失败不打扰主流程（队列保留，下次再试）
  }
})

// ---------- 批量上传结果（上传成功后出现在最近上传下方） ----------
const results = ref<UploadResult[]>([])
const resultsSection = ref<HTMLElement | null>(null)

const handleUploadSuccess = (info: UploadResult) => {
  results.value.push(info)
  if (results.value.length === 1) {
    nextTick(() => resultsSection.value?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }
  // 乐观插入：上传成功瞬间直接进最近上传（KV 写 + 整轮刷新有延迟，先显示不等待）
  // recordId 理论上必有（uploadSingle 生成），缺失时回退用 url 做 key
  recent.value = [
    {
      id: info.recordId ?? info.url,
      name: info.name || '未命名',
      url: info.url,
      originalUrl: info.originalUrl,
      thumbnailUrl: info.thumbnailUrl,
      size: info.size ?? 0,
      type: info.type || 'image/webp',
      createdAt: Date.now(),
      _optimistic: true,
    },
    ...recent.value,
  ]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 4)
  // 后台静默对账：统计卡 + 侧栏 + 服务端记录为准（同 id 替换乐观行，不闪骨架屏）
  fetchHome(true)
}

const handleUploadFinished = async () => {
  if (!settings.value.autoCopy || results.value.length === 0) return
  const key = settings.value.defaultCopyFormat
  const text = results.value
    .map((r) => buildFormats(r, r.url).find((f) => f.key === key)?.value || '')
    .filter(Boolean)
    .join('\n')
  if (!text) return
  const label = { url: '链接', markdown: 'Markdown', html: 'HTML', bbcode: 'BBCode' }[key]
  if (await copyTextFallback(text)) {
    toast.success(`已自动复制 ${results.value.length} 条${label}`)
  } else {
    toast.info('自动复制失败，请手动复制')
  }
}

const copyText = async (text: string, msg: string) => {
  if (await copyTextFallback(text)) {
    toast.success(msg)
  } else {
    toast.error('复制失败，请尝试手动选中复制')
  }
}

const copyAll = (key: LinkFormatKey) => {
  const text = results.value
    .map((r) => buildFormats(r, r.url).find((f) => f.key === key)?.value || '')
    .filter(Boolean)
    .join('\n')
  if (!text) return
  const label = { url: '链接', markdown: 'Markdown', html: 'HTML', bbcode: 'BBCode' }[key]
  copyText(text, `已复制 ${results.value.length} 条${label}`)
}

const clearResults = () => {
  results.value = []
}

// ---------- 最近上传：搜索 / 刷新 / 网格-列表切换 / 卡片操作 ----------
const keyword = ref('')
const viewMode = ref<'grid' | 'list'>('list')
const showSearch = ref(false)

const filteredRecent = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  if (!kw) return recent.value
  return recent.value.filter((item) => item.name.toLowerCase().includes(kw))
})

// 大图预览灯箱
const selectedLightboxImage = ref<LightboxImage | null>(null)
const showLightbox = ref(false)
const openLightbox = (item: RecentItem) => {
  selectedLightboxImage.value = {
    id: item.id,
    name: item.name,
    url: item.url,
    thumbnailUrl: item.thumbnailUrl,
    size: item.size,
    type: item.type,
    createdAt: item.createdAt,
  }
  showLightbox.value = true
}

// 复制成功的微动效状态追踪
const copiedAction = ref<{ id: string; key: string } | null>(null)
let copiedTimer: ReturnType<typeof setTimeout> | null = null

const recentAction = async (item: RecentItem, action: 'preview' | 'copy' | 'code' | 'delete') => {
  if (action === 'preview') {
    openLightbox(item)
  } else if (action === 'copy') {
    if (await copyTextFallback(item.url)) {
      copiedAction.value = { id: item.id, key: 'copy' }
      toast.success('直链已复制')
      if (copiedTimer) clearTimeout(copiedTimer)
      copiedTimer = setTimeout(() => {
        copiedAction.value = null
      }, 1500)
    } else {
      toast.error('复制失败，请尝试手动复制')
    }
  } else if (action === 'code') {
    const fmt = buildFormats({ url: item.url, name: item.name }, item.url).find((f) => f.key === 'markdown')
    if (fmt && (await copyTextFallback(fmt.value))) {
      copiedAction.value = { id: item.id, key: 'code' }
      toast.success('Markdown 已复制')
      if (copiedTimer) clearTimeout(copiedTimer)
      copiedTimer = setTimeout(() => {
        copiedAction.value = null
      }, 1500)
    } else {
      toast.error('复制失败，请尝试手动复制')
    }
  } else {
    try {
      const { data } = await axios.delete('/image-records', {
        baseURL: '',
        params: { id: item.id },
      })
      if (data.code === 0) {
        recent.value = recent.value.filter((r) => r.id !== item.id)
        toast.success('已移入回收站，30 天内可恢复')
        fetchHome()
      } else {
        toast.error(data.msg || '删除失败')
      }
    } catch {
      toast.error('删除失败')
    }
  }
}

// 最近上传缩略图加载失败 → 统一占位图（防循环）
const IMG_PLACEHOLDER =
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72"><rect width="96" height="72" fill="#e5e7eb"/><g fill="none" stroke="#9ca3af" stroke-width="3" stroke-linecap="round"><circle cx="34" cy="28" r="9"/><path d="M18 56l20-20 14 14 10-10 16 16"/></g></svg>`,
  )
const onThumbError = (e: Event) => {
  const img = e.target as HTMLImageElement
  if (img.dataset.fallback) {
    img.style.visibility = 'hidden'
    return
  }
  img.dataset.fallback = '1'
  img.src = IMG_PLACEHOLDER
}

const goBatch = () => router.push('/admin')
</script>

<template>
  <AppShell>
    <div class="flex min-w-0 flex-col gap-4 sm:gap-5">
      <!-- 统计卡：桌面 4 列；窗口化窄屏 2 列；移动端 2 列 -->
      <div class="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <div
          v-for="card in statCards"
          :key="card.label"
          class="card flex items-center gap-3 p-4 sm:gap-4 sm:p-5"
        >
          <div
            class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl sm:h-12 sm:w-12"
            :class="card.tint"
          >
            <component :is="card.icon" class="h-5 w-5 sm:h-6 sm:w-6" />
          </div>
          <div class="min-w-0">
            <p class="text-xs text-gray-400 dark:text-gray-500">{{ card.label }}</p>
            <p
              class="text-lg font-black leading-snug tabular-nums text-gray-900 sm:text-xl dark:text-white"
              :class="card.valueClass"
            >
              {{ card.value }}
            </p>
            <p class="text-[11px] leading-snug text-gray-400 dark:text-gray-500">{{ card.sub }}</p>
          </div>
        </div>
      </div>

      <!-- 配额告警：当前上传桶空间已满时置顶警示（服务端会同步拒绝上传） -->
      <div
        v-if="overQuota"
        class="flex items-center gap-2 rounded-xl bg-red-50 p-3 text-xs font-semibold leading-relaxed text-red-600 dark:bg-red-500/10 dark:text-red-400"
      >
        <TriangleAlert class="h-4 w-4 shrink-0" />
        「{{ activeBucketLabel }}」空间已用满（{{ formatCompactSize(activeQuotaBytes || 0) }}），新上传将被拒绝；请清理图片或到设置页调大桶配额
      </div>

      <!-- 上传区 -->
      <div class="card overflow-hidden p-4 sm:p-6">
        <div class="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div class="flex flex-wrap items-center gap-2">
            <span class="font-medium text-gray-500 dark:text-gray-400">上传策略</span>
            <span class="text-gray-400 dark:text-gray-500">·</span>
            <span class="text-gray-500 dark:text-gray-400">
              {{
                settings.uploadMode === 'original'
                  ? '不压缩不转换'
                  : `WebP 质量 ${settings.quality}${settings.maxDimension ? ` · ≤${settings.maxDimension}px` : ''}`
              }}
            </span>
            <RouterLink
              to="/settings"
              class="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              调整参数 →
            </RouterLink>
          </div>
          <div class="inline-flex items-center gap-1 rounded-xl bg-gray-100 p-1 dark:bg-gray-800">
            <button
              v-for="opt in ([
                { value: 'original', label: '仅原图' },
                { value: 'webp', label: '仅 WebP' },
                { value: 'both', label: '双份共存' },
              ] as const)"
              :key="opt.value"
              @click="settings.uploadMode = opt.value"
              class="rounded-lg px-2.5 py-1 font-semibold transition-all"
              :class="
                settings.uploadMode === opt.value
                  ? 'bg-white text-indigo-600 shadow-sm dark:bg-gray-700 dark:text-indigo-300'
                  : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
              "
            >
              {{ opt.label }}
            </button>
          </div>
        </div>
        <!-- maxDimension 为长边上限：宽高传同一个值形成正方形包络盒，等价于"长边 ≤ 上限"；0 表示不限制 -->
        <FileUploader
          variant="hero"
          @update:uploadInfo="handleUploadSuccess"
          @upload:finished="handleUploadFinished"
          :maxHeight="settings.maxDimension"
          :maxWidth="settings.maxDimension"
          :quality="settings.quality"
          :generateThumbnail="settings.generateThumbnail"
          :thumbnailMaxWidth="400"
          :thumbnailMaxHeight="800"
          :thumbnailQuality="0.8"
        />
      </div>

      <!-- 最近上传 -->
      <div class="flex flex-col gap-3 sm:gap-4">
        <div class="flex flex-wrap items-center gap-2 sm:gap-3">
          <h2 class="mr-auto text-base font-bold text-gray-900 sm:text-lg dark:text-white">最近上传</h2>
          <!-- 搜索：窄屏收起为图标按钮 -->
          <div class="relative hidden sm:block">
            <Search class="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              v-model="keyword"
              type="text"
              placeholder="搜索文件名..."
              class="h-9 w-44 rounded-xl border border-gray-200 bg-white pl-9 pr-8 text-xs outline-none transition-all placeholder:text-gray-400 focus:w-56 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 lg:w-52 dark:border-gray-700 dark:bg-gray-800/60 dark:text-gray-100"
            />
            <button
              v-if="keyword"
              @click="keyword = ''"
              class="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              title="清空搜索"
            >
              <X class="h-3.5 w-3.5" />
            </button>
          </div>
          <button
            v-if="!showSearch"
            @click="showSearch = true"
            class="flex h-9 w-9 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-500 shadow-sm sm:hidden dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400"
            title="搜索"
          >
            <Search class="h-4 w-4" />
          </button>
          <button
            @click="goBatch"
            class="flex h-9 items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 text-xs font-semibold text-gray-600 shadow-sm transition-colors hover:border-indigo-200 hover:text-indigo-600 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:border-indigo-500/40 dark:hover:text-indigo-300"
          >
            <SlidersHorizontal class="h-3.5 w-3.5" />
            <span class="hidden sm:inline">批量操作</span>
          </button>
          <button
            @click="() => fetchHome()"
            class="flex h-9 items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 text-xs font-semibold text-gray-600 shadow-sm transition-colors hover:border-indigo-200 hover:text-indigo-600 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:border-indigo-500/40 dark:hover:text-indigo-300"
            title="刷新"
          >
            <RefreshCw class="h-3.5 w-3.5" :class="loadingStats ? 'animate-spin' : ''" />
            <span class="hidden sm:inline">刷新</span>
          </button>
          <div class="flex h-9 items-center gap-0.5 rounded-xl border border-gray-200 bg-white p-1 shadow-sm dark:border-gray-700 dark:bg-gray-800">
            <button
              @click="viewMode = 'list'"
              class="flex h-7 w-7 items-center justify-center rounded-lg transition-colors"
              :class="viewMode === 'list' ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300' : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-200'"
              title="列表视图"
            >
              <List class="h-4 w-4" />
            </button>
            <button
              @click="viewMode = 'grid'"
              class="flex h-7 w-7 items-center justify-center rounded-lg transition-colors"
              :class="viewMode === 'grid' ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300' : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-200'"
              title="网格视图"
            >
              <LayoutGrid class="h-4 w-4" />
            </button>
          </div>
        </div>

        <!-- 移动端展开的搜索框 -->
        <div v-if="showSearch" class="relative sm:hidden">
          <Search class="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            v-model="keyword"
            type="text"
            placeholder="搜索文件名..."
            class="h-10 w-full rounded-xl border border-gray-200 bg-white pl-9 pr-9 text-sm outline-none placeholder:text-gray-400 focus:border-indigo-400 dark:border-gray-700 dark:bg-gray-800/60 dark:text-gray-100"
          />
          <button
            @click="showSearch = false; keyword = ''"
            class="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
            title="关闭搜索"
          >
            <X class="h-4 w-4" />
          </button>
        </div>

        <!-- 骨架屏：首屏/刷新加载中占位 -->
        <div v-if="loadingStats && filteredRecent.length === 0" class="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 2xl:grid-cols-4">
          <div v-for="i in 4" :key="i" class="card overflow-hidden">
            <div class="aspect-[4/3] shimmer-placeholder" />
            <div class="p-3 space-y-2">
              <div class="h-4 w-3/4 rounded-md shimmer-placeholder" />
              <div class="h-3 w-1/2 rounded-md shimmer-placeholder" />
            </div>
          </div>
        </div>

        <!-- 空态 -->
        <div v-else-if="!loadingStats && filteredRecent.length === 0" class="card flex flex-col items-center justify-center gap-2 p-10 text-center">
          <CloudUpload class="h-10 w-10 text-gray-300 dark:text-gray-600" />
          <p class="text-sm font-semibold text-gray-500 dark:text-gray-400">{{ keyword ? '没有匹配的图片' : '还没有上传记录' }}</p>
          <p v-if="keyword" class="text-xs text-gray-400 dark:text-gray-500">换个条件试试</p>
        </div>

        <!-- 网格视图：桌面 4 列；窗口化 2~3 列；移动端 2 列 (FLIP 列表动效) -->
        <TransitionGroup
          v-else-if="viewMode === 'grid'"
          name="card-list"
          tag="div"
          class="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 2xl:grid-cols-4"
        >
          <div
            v-for="item in filteredRecent"
            :key="item.id"
            class="card group overflow-hidden"
          >
            <div class="relative aspect-[4/3] overflow-hidden bg-gray-100 dark:bg-gray-800">
              <a :href="item.url" @click.prevent="openLightbox(item)" title="点击大图预览" class="block h-full w-full cursor-zoom-in">
                <img
                  :src="item.thumbnailUrl || item.url"
                  :alt="item.name"
                  loading="lazy"
                  decoding="async"
                  class="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  @error="onThumbError"
                />
              </a>
            </div>
            <div class="p-3">
              <p class="truncate text-xs font-semibold text-gray-800 sm:text-sm dark:text-gray-100" :title="item.name">{{ item.name }}</p>
              <p class="mt-1 flex items-center gap-1.5 text-[11px] tabular-nums text-gray-400 dark:text-gray-500">
                <span>{{ formatCompactSize(item.size) }}</span>
                <span class="rounded bg-gray-100 px-1 py-px text-[10px] font-bold uppercase dark:bg-gray-800">{{ formatTypeBadge(item.type, item.originalUrl) }}</span>
                <span>{{ formatRecentTime(item.createdAt) }}</span>
              </p>
              <div class="mt-2 flex items-center gap-1">
                <button
                  v-for="act in ([
                    { key: 'preview', icon: ZoomIn, title: '大图预览' },
                    { key: 'copy', icon: Copy, title: '复制直链' },
                    { key: 'code', icon: FileCode2, title: '复制 Markdown' },
                    { key: 'delete', icon: Trash2, title: '移入回收站' },
                  ] as const)"
                  :key="act.key"
                  @click="recentAction(item, act.key)"
                  :title="act.title"
                  class="flex h-8 flex-1 items-center justify-center rounded-lg text-gray-400 transition-all hover:bg-indigo-50 hover:text-indigo-600 active:scale-95 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-300"
                  :class="[
                    act.key === 'delete' ? 'hover:!bg-red-50 hover:!text-red-500 dark:hover:!bg-red-500/10 dark:hover:!text-red-400' : '',
                    copiedAction?.id === item.id && copiedAction?.key === act.key ? 'text-emerald-500 font-bold bg-emerald-50 dark:bg-emerald-500/15' : ''
                  ]"
                >
                  <component
                    :is="copiedAction?.id === item.id && copiedAction?.key === act.key ? Check : act.icon"
                    class="h-4 w-4"
                  />
                </button>
              </div>
            </div>
          </div>
        </TransitionGroup>

        <!-- 列表视图 (FLIP 列表动效) -->
        <TransitionGroup
          v-else
          name="card-list"
          tag="div"
          class="card divide-y divide-gray-100 overflow-hidden dark:divide-gray-800"
        >
          <div
            v-for="item in filteredRecent"
            :key="item.id"
            class="flex items-center gap-3 px-3 py-2.5 sm:px-4"
          >
            <a :href="item.url" @click.prevent="openLightbox(item)" class="h-11 w-11 shrink-0 cursor-zoom-in overflow-hidden rounded-lg bg-gray-100 dark:bg-gray-800" title="点击大图预览">
              <img
                :src="item.thumbnailUrl || item.url"
                :alt="item.name"
                loading="lazy"
                decoding="async"
                class="h-full w-full object-cover"
                @error="onThumbError"
              />
            </a>
            <div class="min-w-0 flex-1">
              <p class="truncate text-xs font-semibold text-gray-800 sm:text-sm dark:text-gray-100" :title="item.name">{{ item.name }}</p>
              <p class="mt-0.5 flex items-center gap-1.5 text-[11px] tabular-nums text-gray-400 dark:text-gray-500">
                <span>{{ formatCompactSize(item.size) }}</span>
                <span class="hidden rounded bg-gray-100 px-1 py-px text-[10px] font-bold uppercase sm:inline dark:bg-gray-800">{{ formatTypeBadge(item.type, item.originalUrl) }}</span>
                <span>{{ formatRecentTime(item.createdAt) }}</span>
              </p>
            </div>
            <div class="flex shrink-0 items-center gap-0.5">
              <button @click="recentAction(item, 'preview')" title="大图预览" class="rounded-lg p-2 text-gray-400 transition-colors hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-300">
                <ZoomIn class="h-4 w-4" />
              </button>
              <button
                @click="recentAction(item, 'copy')"
                title="复制直链"
                class="rounded-lg p-2 text-gray-400 transition-colors hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-300"
                :class="copiedAction?.id === item.id && copiedAction?.key === 'copy' ? 'text-emerald-500 bg-emerald-50 dark:bg-emerald-500/15' : ''"
              >
                <component :is="copiedAction?.id === item.id && copiedAction?.key === 'copy' ? Check : Copy" class="h-4 w-4" />
              </button>
              <button
                @click="recentAction(item, 'code')"
                title="复制 Markdown"
                class="hidden rounded-lg p-2 text-gray-400 transition-colors hover:bg-indigo-50 hover:text-indigo-600 sm:block dark:hover:bg-indigo-500/15 dark:hover:text-indigo-300"
                :class="copiedAction?.id === item.id && copiedAction?.key === 'code' ? 'text-emerald-500 bg-emerald-50 dark:bg-emerald-500/15' : ''"
              >
                <component :is="copiedAction?.id === item.id && copiedAction?.key === 'code' ? Check : FileCode2" class="h-4 w-4" />
              </button>
              <button @click="recentAction(item, 'delete')" title="移入回收站" class="rounded-lg p-2 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-500/10 dark:hover:text-red-400">
                <Trash2 class="h-4 w-4" />
              </button>
            </div>
          </div>
        </TransitionGroup>
      </div>

      <!-- 上传结果列表 -->
      <Transition
        enter-active-class="transition-all duration-700 ease-out"
        enter-from-class="opacity-0 translate-y-12 scale-95"
        enter-to-class="opacity-100 translate-y-0 scale-100"
        leave-active-class="transition-all duration-300 ease-in"
        leave-from-class="opacity-100 translate-y-0 scale-100"
        leave-to-class="opacity-0 translate-y-8 scale-95"
      >
        <div v-if="results.length" ref="resultsSection" class="flex flex-col gap-4">
          <div class="card flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
            <p class="text-sm font-semibold text-gray-700 dark:text-gray-200">
              上传成功 <span class="text-indigo-600 dark:text-indigo-400">{{ results.length }}</span> 张
            </p>
            <div class="flex flex-wrap items-center gap-2">
              <button
                @click="copyAll('url')"
                class="flex h-8 items-center gap-1.5 rounded-lg bg-gray-100 px-3 text-xs font-semibold text-gray-600 transition-colors hover:bg-indigo-50 hover:text-indigo-600 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-300"
              >
                <Link2 class="h-3.5 w-3.5" />
                复制全部链接
              </button>
              <button
                @click="copyAll('markdown')"
                class="flex h-8 items-center gap-1.5 rounded-lg bg-gray-100 px-3 text-xs font-semibold text-gray-600 transition-colors hover:bg-indigo-50 hover:text-indigo-600 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-300"
              >
                <Braces class="h-3.5 w-3.5" />
                复制全部 Markdown
              </button>
              <button
                @click="copyAll('html')"
                class="flex h-8 items-center gap-1.5 rounded-lg bg-gray-100 px-3 text-xs font-semibold text-gray-600 transition-colors hover:bg-indigo-50 hover:text-indigo-600 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-300"
              >
                <Code2 class="h-3.5 w-3.5" />
                复制全部 HTML
              </button>
              <button
                @click="copyAll('bbcode')"
                class="flex h-8 items-center gap-1.5 rounded-lg bg-gray-100 px-3 text-xs font-semibold text-gray-600 transition-colors hover:bg-indigo-50 hover:text-indigo-600 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-300"
              >
                <Hash class="h-3.5 w-3.5" />
                复制全部 BBCode
              </button>
              <button
                @click="clearResults"
                class="flex h-8 items-center gap-1.5 rounded-lg bg-red-50 px-3 text-xs font-semibold text-red-500 transition-colors hover:bg-red-100 dark:bg-red-900/30 dark:text-red-400 dark:hover:bg-red-900/50"
              >
                <Trash2 class="h-3.5 w-3.5" />
                清空结果
              </button>
            </div>
          </div>

          <ResultCard v-for="(info, idx) in results" :key="idx + '-' + (info.name || idx)" :info="info" />
        </div>
      </Transition>

      <!-- 去图片列表 -->
      <button
        v-if="stats && stats.count > 4"
        @click="router.push('/admin')"
        class="card group flex items-center justify-center gap-2 p-3.5 text-sm font-semibold text-gray-500 transition-colors hover:text-indigo-600 dark:text-gray-400 dark:hover:text-indigo-300"
      >
        查看全部 {{ stats.count }} 张图片
        <ArrowRight class="h-4 w-4 transition-transform group-hover:translate-x-1" />
      </button>
    </div>

    <!-- 内置大图沉浸式预览灯箱 -->
    <ImageLightboxModal
      :open="showLightbox"
      :image="selectedLightboxImage"
      @close="showLightbox = false"
    />
  </AppShell>
</template>
