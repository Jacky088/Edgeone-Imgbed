<template>
  <div class="w-full">
    <!-- hero 形态：目标图风格的大拖拽区（首页用）；default 形态：紧凑上传框 -->
    <label
      v-if="variant === 'hero'"
      class="group relative flex min-h-[220px] w-full cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition-all duration-300 sm:min-h-[260px] sm:p-10"
      :class="[
        isDragging
          ? 'scale-[1.01] border-indigo-500 bg-indigo-50/70 shadow-xl shadow-indigo-500/10 ring-4 ring-indigo-500/20 dark:bg-indigo-500/15'
          : 'border-gray-300 hover:border-indigo-400 hover:bg-indigo-50/30 dark:border-gray-700 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/5',
      ]"
      @dragover.prevent="isDragging = true"
      @dragleave.prevent="isDragging = false"
      @drop.prevent="onDrop"
    >
      <input type="file" accept="image/*" multiple @change="onFileChange" class="hidden" />
      <div v-if="tasks.length === 0 || batchCompleted" class="flex flex-col items-center gap-3 transition-transform duration-300 group-hover:-translate-y-1">
        <div
          class="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-500 shadow-sm transition-all sm:h-16 sm:w-16 dark:bg-indigo-500/15 dark:text-indigo-300"
          :class="isDragging ? 'scale-110 bg-indigo-100 text-indigo-600 dark:bg-indigo-500/30' : 'group-hover:bg-indigo-100 dark:group-hover:bg-indigo-500/25'"
        >
          <UploadCloud class="h-7 w-7 sm:h-8 sm:w-8 transition-transform duration-200" :class="isDragging ? 'scale-110' : ''" />
        </div>
        <div class="space-y-1">
          <p class="text-base font-bold text-gray-800 sm:text-lg dark:text-gray-100">
            {{ isDragging ? '快松手！' : '点击或拖拽上传' }}
          </p>
          <p class="mx-auto max-w-md text-xs leading-relaxed text-gray-400 sm:text-sm dark:text-gray-500">
            支持 JPG、PNG、GIF、WebP（CNB 最大 5MB，其他存储桶按实际限制），可批量多选、Ctrl+V 粘贴或拖入整个文件夹
          </p>
        </div>
      </div>
      <div v-else class="flex w-full flex-col items-center gap-3">
        <div class="flex items-center gap-3">
          <img
            v-if="displayTask?.previewUrl"
            :src="displayTask.previewUrl"
            :alt="displayTask?.rawName"
            class="h-16 w-16 rounded-xl object-cover shadow-md ring-1 ring-gray-900/5 sm:h-20 sm:w-20 dark:ring-white/10"
          />
          <div class="text-left">
            <p class="max-w-[200px] truncate text-sm font-semibold text-gray-900 sm:max-w-[280px] dark:text-gray-100">{{ displayTask?.rawName }}</p>
            <p class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
              <template v-if="displayTask?.status === 'processing'">正在压缩 {{ processingIndex }}/{{ tasks.length }}</template>
              <template v-else>共 {{ tasks.length }} 张，已就绪 {{ readyCount }}</template>
            </p>
          </div>
          <button
            @click.stop="clearAll"
            class="rounded-full bg-white p-1 text-red-500 shadow-md hover:text-red-600 dark:bg-gray-800 dark:text-red-400"
            title="清空"
          >
            <XCircle class="h-5 w-5" />
          </button>
        </div>
      </div>
    </label>

    <label
      v-else
      class="group relative flex min-h-[280px] w-full cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed p-6 text-center transition-all duration-300 sm:min-h-[320px] sm:p-10"
      :class="[
        isDragging
          ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-500/10 scale-[1.02]'
          : 'border-gray-300 dark:border-gray-700 hover:border-indigo-400 hover:bg-gray-50/50 dark:hover:bg-gray-800/50',
      ]"
      @dragover.prevent="isDragging = true"
      @dragleave.prevent="isDragging = false"
      @drop.prevent="onDrop"
    >
      <input type="file" accept="image/*" multiple @change="onFileChange" class="hidden" />

      <div v-if="tasks.length === 0 || batchCompleted" class="flex flex-col items-center gap-4 transition-transform duration-300 group-hover:-translate-y-1">
        <div class="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 shadow-sm transition-colors group-hover:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-300 dark:group-hover:bg-indigo-500/25">
          <UploadCloud class="h-8 w-8" />
        </div>
        <div class="space-y-1">
          <p class="text-lg font-semibold text-gray-700 dark:text-gray-200">
            {{ isDragging ? '快松手！' : '点击或拖拽上传' }}
          </p>
          <p class="text-sm text-gray-400 dark:text-gray-500">
            支持 JPG, PNG, GIF, WebP（CNB 最大 5MB，其他存储桶按实际限制），可批量多选、Ctrl+V 粘贴或拖入整个文件夹
          </p>
        </div>
      </div>

      <div v-else-if="displayTask && displayTask.status === 'processing'" class="flex flex-col items-center gap-3 text-indigo-600 dark:text-indigo-400">
        <Loader2 class="h-10 w-10 animate-spin" />
        <span class="text-sm font-medium">正在压缩处理 {{ processingIndex }}/{{ tasks.length }}：{{ displayTask.rawName }}</span>
      </div>

      <div v-else-if="displayTask" class="flex w-full flex-col items-center gap-4">
        <div class="relative">
           <img
            v-if="displayTask.previewUrl"
            :src="displayTask.previewUrl"
            :alt="displayTask.rawName"
            class="h-28 w-28 rounded-2xl border-4 border-white object-cover shadow-lg ring-1 ring-gray-900/5 dark:border-gray-700 dark:ring-white/5"
          />
           <div v-else class="flex h-16 w-16 items-center justify-center rounded-2xl bg-green-50 text-green-600 dark:bg-green-900/30 dark:text-green-400">
              <FileImage class="h-8 w-8" />
           </div>
           <button
            @click.stop="clearAll"
            class="absolute -right-2 -top-2 rounded-full bg-white text-red-500 shadow-md hover:text-red-600 dark:bg-gray-800 dark:text-red-400"
          >
             <XCircle class="h-5 w-5" />
          </button>
        </div>
        <div class="text-center">
          <p class="max-w-[200px] truncate text-sm font-medium text-gray-900 dark:text-gray-100">{{ displayTask.rawName }}</p>
          <div class="mt-1 flex items-center justify-center gap-2 text-xs text-gray-500 dark:text-gray-400">
            <span class="rounded bg-gray-100 px-1.5 py-0.5 dark:bg-gray-800">{{ (displayTask.rawSize / 1024).toFixed(1) }} KB</span>
            <template v-if="displayTask.compressionRatio > 0">
              <span>→</span>
              <span class="rounded bg-green-50 px-1.5 py-0.5 text-green-600 dark:bg-green-900/30 dark:text-green-400">减少 {{ displayTask.compressionRatio.toFixed(0) }}%</span>
            </template>
            <span v-else class="rounded bg-indigo-50 px-1.5 py-0.5 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">原图直传</span>
          </div>
          <div v-if="tasks.length > 1" class="mt-2 inline-flex rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
            共 {{ tasks.length }} 张，已就绪 {{ readyCount }}
          </div>
        </div>
      </div>
    </label>

    <!-- 批量任务列表：逐张展示状态 -->
    <div v-if="tasks.length > 0" class="mt-4 space-y-1.5">
      <div
        v-for="(t, idx) in tasks"
        :key="t.id"
        class="flex items-center justify-between gap-3 rounded-xl bg-gray-50/80 px-3 py-2 text-xs dark:bg-gray-800/60"
      >
        <span class="min-w-0 truncate text-gray-700 dark:text-gray-200" :title="t.rawName">
          {{ idx + 1 }}. {{ t.rawName }}
        </span>
        <span class="flex shrink-0 items-center gap-1.5">
          <template v-if="t.status === 'queued'">
            <span class="rounded bg-gray-200 px-1.5 py-0.5 font-bold text-gray-500 dark:bg-gray-700 dark:text-gray-400">等待压缩</span>
          </template>
          <template v-else-if="t.status === 'processing'">
            <Loader2 class="h-3.5 w-3.5 animate-spin text-indigo-500" />
            <span class="font-bold text-indigo-500">压缩中</span>
          </template>
          <template v-else-if="t.status === 'ready'">
            <span class="rounded bg-gray-100 px-1.5 py-0.5 font-bold text-gray-500 dark:bg-gray-700 dark:text-gray-400">就绪</span>
          </template>
          <template v-else-if="t.status === 'uploading'">
            <Loader2 class="h-3.5 w-3.5 animate-spin text-indigo-500" />
            <span class="font-bold text-indigo-500">{{ t.progress }}%</span>
          </template>
          <template v-else-if="t.status === 'success'">
            <CheckCircle2 class="h-3.5 w-3.5 text-green-500" />
            <span class="font-bold text-green-500">完成</span>
          </template>
          <template v-else>
            <XCircle class="h-3.5 w-3.5 text-red-500" :title="t.errorMsg" />
            <span class="font-bold text-red-500" :title="t.errorMsg">失败</span>
            <button
              @click="retryTask(t)"
              :disabled="uploading"
              class="rounded bg-red-50 px-1.5 py-0.5 font-bold text-red-500 transition-colors hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-red-900/30 dark:text-red-400 dark:hover:bg-red-900/50"
            >重试</button>
          </template>
        </span>
      </div>
    </div>

    <!-- 被拒文件：展示原因，不参与上传 -->
    <div v-if="rejectedFiles.length > 0" class="mt-2 space-y-1">
      <div
        v-for="r in rejectedFiles"
        :key="r.id"
        class="flex items-center justify-between gap-3 rounded-xl bg-gray-50/60 px-3 py-1.5 text-xs dark:bg-gray-800/40"
      >
        <span class="min-w-0 truncate text-gray-400 dark:text-gray-500" :title="r.name">{{ r.name }}</span>
        <span class="shrink-0 rounded bg-gray-200/70 px-1.5 py-0.5 font-bold text-gray-400 dark:bg-gray-700/60 dark:text-gray-500">{{ r.reason }}</span>
      </div>
    </div>

    <div v-if="uploading && uploadTask" class="mt-6 space-y-2">
      <div class="flex justify-between text-xs font-bold text-indigo-600 dark:text-indigo-400">
        <span class="min-w-0 truncate">正在上传 {{ uploadIndex }}/{{ tasks.length }}：{{ uploadTask.rawName }}</span>
        <span class="shrink-0">{{ uploadTask.progress }}%</span>
      </div>
      <Progress :model-value="uploadTask.progress" class="h-4" />
    </div>

    <!-- hero 形态：目标图风格的渐变大按钮；default 形态：原全宽品牌按钮 -->
    <button
      v-if="variant === 'hero'"
      class="mx-auto mt-6 flex h-12 w-full max-w-md items-center justify-center gap-2 rounded-xl text-base font-bold text-white shadow-lg shadow-indigo-500/30 transition-all brand-gradient hover:brightness-110 hover:shadow-xl hover:shadow-indigo-500/40 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70 sm:w-auto sm:min-w-[280px] sm:px-12"
      :disabled="!canUpload || uploading"
      @click="startUpload"
    >
      {{ uploading ? '正在飞速上传...' : tasks.length > 1 ? `上传图片（${tasks.length} 张）` : '上传图片' }}
      <ArrowRight v-if="!uploading" class="h-5 w-5" />
    </button>
    <button
      v-else
      class="mt-6 w-full h-12 rounded-xl text-base font-bold text-white shadow-lg shadow-indigo-500/30 transition-all
             brand-gradient hover:brightness-110
             hover:-translate-y-0.5 active:translate-y-0 active:shadow-sm disabled:opacity-70 disabled:cursor-not-allowed"
      :disabled="!canUpload || uploading"
      @click="startUpload"
    >
      {{ uploading ? '正在飞速上传...' : tasks.length > 1 ? `开始上传（${tasks.length} 张）` : '开始上传图片' }}
    </button>

    <p v-if="errorMsg" class="mt-4 text-center text-sm font-medium text-red-500 animate-shake">
      {{ errorMsg }}
    </p>

    <!-- 全窗口拖拽遮罩：拖到页面任意位置都能松手上传（Teleport 到 body，避免祖先 backdrop-filter 劫持 fixed 定位） -->
    <Teleport to="body">
      <Transition
        enter-active-class="transition duration-200 ease-out"
        enter-from-class="opacity-0"
        enter-to-class="opacity-100"
        leave-active-class="transition duration-150 ease-in"
        leave-from-class="opacity-100"
        leave-to-class="opacity-0"
      >
        <div v-if="windowDragging" class="fixed inset-0 z-[80] bg-indigo-500/10 p-4 backdrop-blur-sm sm:p-8">
          <div class="flex h-full w-full flex-col items-center justify-center gap-4 rounded-3xl border-4 border-dashed border-indigo-500/70 bg-white/80 dark:bg-gray-900/80">
            <UploadCloud class="h-14 w-14 animate-bounce text-indigo-600 dark:text-indigo-400" />
            <p class="text-xl font-bold text-indigo-600 dark:text-indigo-300">松手即可上传</p>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- 集中提示弹窗：格式拒绝 / CNB 5MB 超限 -->
    <Teleport to="body">
      <div
        v-if="alertModal"
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
        @click.self="alertModal = null"
      >
        <div class="card w-full max-w-sm p-6 text-center">
          <div class="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-500 dark:bg-amber-500/15 dark:text-amber-300">
            <XCircle class="h-6 w-6" />
          </div>
          <h3 class="text-base font-bold text-gray-900 dark:text-white">{{ alertModal.title }}</h3>
          <p class="mt-2 text-sm leading-relaxed text-gray-500 dark:text-gray-400">{{ alertModal.message }}</p>
          <button
            @click="alertModal = null"
            class="mt-5 h-10 w-full rounded-xl brand-gradient text-sm font-bold text-white shadow-lg shadow-indigo-500/25 transition-all hover:opacity-90"
          >
            知道了
          </button>
        </div>
      </div>
    </Teleport>

    <!-- 原图超限/空间不足时的二次确认弹窗 -->
    <ConfirmDialog
      :open="!!downgradeConfirm"
      :title="downgradeConfirm?.title || ''"
      :description="downgradeConfirm?.description || ''"
      confirm-text="仅上传 WebP"
      cancel-text="取消该图"
      tone="warning"
      @confirm="resolveDowngradeConfirm(true)"
      @cancel="resolveDowngradeConfirm(false)"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import axios from '@/utils/axios'
import type { AxiosProgressEvent } from 'axios'
import { Progress } from '@/components/ui/progress'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import { toast } from 'vue-sonner'
import { UploadCloud, XCircle, Loader2, FileImage, CheckCircle2, ArrowRight } from 'lucide-vue-next'
import { useUploadSettings } from '@/composables/useUploadSettings'
import { useBucket } from '@/composables/useBucket'
import { useSiteConfig } from '@/composables/useSiteConfig'

// 本机上传目标（顶栏下拉）：随每个上传请求下发，服务端校验
import { useGlobalStats } from '@/composables/useGlobalStats'
import { useStorageUsage } from '@/composables/useStorageUsage'
import { enqueuePendingRecord, type PendingRecord } from '@/utils/pendingRecords'
import { hashBlob, lookupHash, rememberHash } from '@/utils/dedupeCache'

// 原始文件上限：客户端 30MB（压缩前的手机照片/截图）；压缩产物仍受服务端
// MAX_UPLOAD_MB（默认 25MB）约束。批量批次大小与 KV 批量写接口上限一致
const RAW_MAX_MB = 30
const BATCH_FLUSH_SIZE = 50

interface Props {
  /** hero：首页目标图风格大拖拽区 + 渐变大按钮；default：原紧凑形态 */
  variant?: 'hero' | 'default'
  maxWidth?: number
  maxHeight?: number
  quality?: number
  generateThumbnail?: boolean
  thumbnailMaxWidth?: number
  thumbnailMaxHeight?: number
  thumbnailQuality?: number
}

interface UploadInfo {
  url: string
  urlOriginal?: string
  originalUrl?: string
  originalSize?: number
  thumbnailUrl?: string
  thumbnailOriginalUrl?: string
  name: string
  size: number
  type: string
  compressionRatio: number
  width: number
  height: number
  hasThumbnail: boolean
  thumbnailWidth: number
  thumbnailHeight: number
  thumbnailSize: number
  /** KV 记录 id：uploadSingle 内生成并写 KV，父组件据此做乐观插入 */
  recordId: string
}

interface CompressResult {
  compressedFile: File
  width: number
  height: number
}

interface ThumbnailResult {
  thumbnailFile: File
  width: number
  height: number
  size: number
}

// 被拒文件：仅展示原因，不参与上传
interface RejectedFile {
  id: string
  name: string
  reason: string
}

// 批量上传任务：queued → processing(压缩) → ready → uploading → success / error
interface UploadTask {
  id: string
  rawFile: File
  rawName: string
  rawSize: number
  previewUrl: string
  file: File | null
  originalFile: File | null
  thumbnailFile: File | null
  status: 'queued' | 'processing' | 'ready' | 'uploading' | 'success' | 'error'
  progress: number
  compressionRatio: number
  width: number
  height: number
  thumbnailWidth: number
  thumbnailHeight: number
  thumbnailSize: number
  /** 压缩产物 SHA-256（秒传查重 key），hashBlob 失败时为 null */
  contentHash: string | null
  errorMsg: string
}

interface UploadResponse {
  code: number
  msg?: string
  data: {
    url: string
    thumbnailUrl?: string
    assets?: {
      path: string
    }
    thumbnailAssets?: {
      path: string
    }
  }
}

// 拼接 CNB 源站直链（确保恰好一个斜杠，且 path 缺失时返回空串而非 "undefined"）
function toCnbUrl(path?: string): string {
  // S3 标记路径（s3-{id}/…）没有 CNB 原生直链，urlOriginal 留空（结果卡按条件渲染）
  if (!path || /^s3-[a-z0-9][a-z0-9-]{0,30}\//.test(path)) return ''
  return `https://cnb.cool/${path.replace(/^\//, '')}`
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'default',
  maxWidth: 0,
  maxHeight: 0,
  quality: 0.7,
  generateThumbnail: false,
  thumbnailMaxWidth: 200,
  thumbnailMaxHeight: 200,
  thumbnailQuality: 0.9,
})

const emit = defineEmits<{
  'update:uploadInfo': [uploadInfo: UploadInfo]
  /** 一批上传全部结束（无论成败），供父组件做自动复制等收尾 */
  'upload:finished': []
}>()

const { settings } = useUploadSettings()
const { maxUploadMb } = useSiteConfig()
const { effectiveId, storages } = useBucket()
// 分桶累计统计（配额前置校验用；服务端在上传接口仍会强制校验）
const { stats: liveStats } = useGlobalStats()
const { fetchUsage } = useStorageUsage()

const tasks = ref<UploadTask[]>([])
const rejectedFiles = ref<RejectedFile[]>([])
// 集中提示弹窗（格式拒绝 / CNB 5MB 超限），替代零散 toast
const alertModal = ref<{ title: string; message: string } | null>(null)

// 原图超限/空间不足时二次确认弹窗（并发上传时通过链式队列逐张弹窗）
const downgradeConfirm = ref<{
  title: string
  description: string
  resolve: (ok: boolean) => void
} | null>(null)
let confirmChain: Promise<boolean> = Promise.resolve(true)

function requestDowngradeConfirm(title: string, description: string): Promise<boolean> {
  const next = confirmChain.then(
    () =>
      new Promise<boolean>((resolve) => {
        downgradeConfirm.value = { title, description, resolve }
      }),
  )
  confirmChain = next.catch(() => false)
  return next
}

function resolveDowngradeConfirm(ok: boolean) {
  const cur = downgradeConfirm.value
  downgradeConfirm.value = null
  cur?.resolve(ok)
}
const CNB_MAX_BYTES = 5 * 1024 * 1024
// 整批全部上传成功后置 true：顶部拖拽区恢复空状态，下方任务列表（完成状态）保留展示
const batchCompleted = ref<boolean>(false)
const processingIndex = ref(0)
const uploading = ref<boolean>(false)
const uploadIndex = ref(0)
const errorMsg = ref<string>('')
const isDragging = ref<boolean>(false)

// 全窗口拖拽：拖到页面任意位置都能松手上传
const windowDragging = ref<boolean>(false)
let dragDepth = 0

// 队首任务：拖拽区预览当前批次第一张
const displayTask = computed<UploadTask | null>(() => tasks.value[0] || null)
// 就绪待传数量
const readyCount = computed(() => tasks.value.filter((t) => t.status === 'ready').length)
// 正在上传的任务
const uploadTask = computed<UploadTask | null>(
  () => tasks.value.find((t) => t.status === 'uploading') || null,
)
// 有可传任务且不在压缩/上传中
const canUpload = computed(
  () =>
    !uploading.value &&
    tasks.value.some((t) => t.status === 'ready') &&
    !tasks.value.some((t) => t.status === 'processing'),
)

// 按命名规则生成存储文件名（保留原扩展名）
function buildStoredName(originalName: string): string {
  const ext = (originalName.match(/\.\w+$/)?.[0] || '').toLowerCase()
  if (settings.value.namingRule === 'timestamp') {
    const d = new Date()
    const pad = (n: number) => String(n).padStart(2, '0')
    const ts = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
    return `${ts}${ext}`
  }
  if (settings.value.namingRule === 'random') {
    return `${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}${ext}`
  }
  return originalName
}

// 粘贴的截图通常是无意义名字（image.png 等），自动改成可读的 screenshot-时间戳
function isMeaninglessName(name: string): boolean {
  return /^(image|截图|screenshot|屏幕截图)[\s\S]*\.(png|jpe?g|webp|gif|bmp)$/i.test(name)
}

function buildScreenshotName(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `screenshot-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.png`
}

async function compressImageToWebp(
  file: File,
  quality: number = 0.7,
  maxWidth: number = 0,
  maxHeight: number = 0,
): Promise<CompressResult> {
  // 一次解码复用：decode（File → ImageBitmap）只做一次，后续 toBlob 直接用
  const bitmap = await createImageBitmap(file).catch(() => null)
  if (!bitmap) throw new Error('图片加载失败')

  try {
    let width = bitmap.width
    let height = bitmap.height

    if (maxWidth > 0 || maxHeight > 0) {
      if (maxWidth > 0 && maxHeight > 0) {
        const ratio = Math.min(maxWidth / width, maxHeight / height)
        if (ratio < 1) {
          width = Math.round(width * ratio)
          height = Math.round(height * ratio)
        }
      } else if (maxWidth > 0 && width > maxWidth) {
        const ratio = maxWidth / width
        width = maxWidth
        height = Math.round(height * ratio)
      } else if (maxHeight > 0 && height > maxHeight) {
        const ratio = maxHeight / height
        height = maxHeight
        width = Math.round(width * ratio)
      }
    }

    const blob = await canvasToWebp(bitmap, width, height, quality, 'WebP 转换失败')
    const compressedFile = new File([blob], file.name.replace(/\.\w+$/, '.webp'), {
      type: 'image/webp',
    })
    return { compressedFile, width, height }
  } finally {
    bitmap.close()
  }
}

async function generateThumbnailImage(file: File): Promise<ThumbnailResult> {
  const bitmap = await createImageBitmap(file).catch(() => null)
  if (!bitmap) throw new Error('图片加载失败')

  try {
    let width = bitmap.width
    let height = bitmap.height
    const maxWidth = props.thumbnailMaxWidth
    const maxHeight = props.thumbnailMaxHeight

    if (width > maxWidth || height > maxHeight) {
      const ratio = Math.min(maxWidth / width, maxHeight / height)
      width = Math.round(width * ratio)
      height = Math.round(height * ratio)
    }

    const blob = await canvasToWebp(bitmap, width, height, props.thumbnailQuality, '缩略图生成失败')
    const thumbnailFile = new File([blob], file.name.replace(/\.\w+$/, '_thumb.webp'), {
      type: 'image/webp',
    })
    return { thumbnailFile, width, height, size: blob.size }
  } finally {
    bitmap.close()
  }
}

// ImageBitmap → canvas 缩放 → WebP blob（压缩与缩略图的公共绘制管线）
function canvasToWebp(
  source: ImageBitmap,
  width: number,
  height: number,
  quality: number,
  errorMsg: string,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      reject(new Error('无法获取 canvas context'))
      return
    }
    canvas.width = width
    canvas.height = height
    ctx.drawImage(source, 0, 0, width, height)
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob)
        else reject(new Error(errorMsg))
      },
      'image/webp',
      quality,
    )
  })
}

function onFileChange(e: Event): void {
  const target = e.target as HTMLInputElement
  const list = target.files ? Array.from(target.files) : []
  if (list.length > 0) {
    handleFiles(list)
  }
  // 允许重复选择同一批文件
  target.value = ''
}

async function onDrop(e: DragEvent): Promise<void> {
  isDragging.value = false
  const list = await resolveDroppedFiles(e.dataTransfer)
  if (list.length > 0) {
    handleFiles(list)
  }
}

// 单张压缩管线：批量主流程与失败重试共用，保证 GIF/原图/双份共存判断一致
async function processTaskFile(t: UploadTask): Promise<void> {
  const mode = settings.value.uploadMode
  // GIF 始终跳过压缩以保留动画；「原始」模式跳过压缩
  const skipCompress = t.rawFile.type === 'image/gif' || mode === 'original'

  if (skipCompress) {
    // 原图直传：按命名规则重命名，尺寸直接读取
    const storedName = buildStoredName(t.rawName)
    t.file = new File([t.rawFile], storedName, { type: t.rawFile.type })
    t.originalFile = null
    const dim = await readImageSize(t.rawFile)
    t.width = dim.width
    t.height = dim.height
    t.compressionRatio = 0
  } else {
    const { compressedFile, width, height } = await compressImageToWebp(
      t.rawFile,
      props.quality,
      props.maxWidth,
      props.maxHeight,
    )
    t.compressionRatio = ((t.rawSize - compressedFile.size) / t.rawSize) * 100
    // 压缩后按命名规则重命名（保留 .webp 扩展名）
    t.file = new File([compressedFile], buildStoredName(compressedFile.name), {
      type: 'image/webp',
    })
    t.width = width
    t.height = height

    // 双份共存：未实际压缩/缩小的 WebP 原图只存一份，其余保留原图用于双份上传
    const isUnchangedWebp =
      t.rawFile.type === 'image/webp' &&
      compressedFile.size >= t.rawSize &&
      props.maxWidth === 0 &&
      props.maxHeight === 0
    if (mode === 'both' && !isUnchangedWebp) {
      const baseOrig = buildStoredName(t.rawName)
      const origName = /\.[^.]+$/.test(baseOrig)
        ? baseOrig.replace(/(\.[^.]+)$/, '_orig$1')
        : `${baseOrig}_orig`
      t.originalFile = new File([t.rawFile], origName, { type: t.rawFile.type })
    } else {
      t.originalFile = null
    }
  }

  if (props.generateThumbnail) {
    const thumbnail = await generateThumbnailImage(t.file)
    t.thumbnailFile = thumbnail.thumbnailFile
    t.thumbnailWidth = thumbnail.width
    t.thumbnailHeight = thumbnail.height
    t.thumbnailSize = thumbnail.size
  }

  // 秒传查重：对最终上传产物算 SHA-256（含存储与上传模式，避免模式切换命中旧缓存）
  if (t.file) {
    const hash = await hashBlob(t.file)
    t.contentHash = hash ? `${effectiveId.value}:${t.originalFile ? 'both' : mode}:${hash}` : null
  }
}

// 批量入口：校验（非图片/超大/重复）→ 建队 → 逐张压缩（压缩失败仅标记该张，不中断批次）
// 上传进行中拒绝新批次：handleFiles 会整体替换 tasks，worker 持有的旧任务收尾统计会错乱
async function handleFiles(list: File[]): Promise<void> {
  if (uploading.value) {
    toast.warning('正在上传中，请等本轮结束后再添加文件')
    return
  }
  const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']

  // 被拒文件逐个记录原因，在队列下方持久展示（toast 只做汇总提醒）
  const rejected: RejectedFile[] = []
  const pushRejected = (name: string, reason: string) => {
    rejected.push({ id: crypto.randomUUID(), name, reason })
  }

  const seen = new Set<string>()
  const valid: File[] = []
  for (const f of list) {
    if (!allowedTypes.includes(f.type)) {
      pushRejected(f.name, '非图片格式')
      continue
    }
    // 拦截超大文件：压缩前直接拒绝并明确告知上限
    if (f.size > RAW_MAX_MB * 1024 * 1024) {
      pushRejected(f.name, `超过 ${RAW_MAX_MB}MB`)
      continue
    }
    // 批内同名/重复判重：NFC 规范化 + 小写对比
    // 覆盖：同一文件拖两次、大小写变体（Windows 文件名不区分大小写，压缩后同名）、Unicode 组合形式差异
    const key = f.name.normalize('NFC').toLowerCase()
    if (seen.has(key)) {
      pushRejected(f.name, '重复/同名')
      continue
    }
    seen.add(key)
    valid.push(f)
  }

  const typeSkipped = rejected.filter((r) => r.reason === '非图片格式').length
  const oversizeSkipped = rejected.filter((r) => r.reason === `超过 ${RAW_MAX_MB}MB`).length
  const dupNames = rejected.filter((r) => r.reason === '重复/同名').map((r) => r.name)
  if (typeSkipped > 0) {
    // 格式拒绝弹窗：明确支持格式清单（拒绝明细仍在队列下方列表展示）
    const names = rejected
      .filter((r) => r.reason === '非图片格式')
      .slice(0, 3)
      .map((r) => r.name)
    alertModal.value = {
      title: '不支持的文件格式',
      message: `仅允许上传 JPG / PNG / GIF / WebP 四种图片格式，其他文件一律拒绝。已跳过 ${typeSkipped} 个文件${names.length > 0 ? `：${names.join('、')}${typeSkipped > 3 ? ' 等' : ''}` : ''}`,
    }
  }
  if (oversizeSkipped > 0) {
    toast.warning(`单张图片最大 ${RAW_MAX_MB}MB！（已跳过 ${oversizeSkipped} 张超大图片）`)
  }
  if (dupNames.length > 0) {
    const shown = dupNames.slice(0, 3).join('、')
    toast.warning(`已跳过 ${dupNames.length} 个重复/同名文件：${shown}${dupNames.length > 3 ? ' 等' : ''}`)
  }

  rejectedFiles.value = rejected
  if (valid.length === 0) return

  // 新一批文件进来：恢复待传状态，旧的完成列表被替换
  batchCompleted.value = false
  revokePreviews()
  tasks.value = valid.map((f) => ({
    id: crypto.randomUUID(),
    rawFile: f,
    rawName: f.name,
    rawSize: f.size,
    previewUrl: URL.createObjectURL(f),
    file: null,
    originalFile: null,
    thumbnailFile: null,
    status: 'queued',
    progress: 0,
    compressionRatio: 0,
    width: 0,
    height: 0,
    thumbnailWidth: 0,
    thumbnailHeight: 0,
    thumbnailSize: 0,
    contentHash: null,
    errorMsg: '',
  }))
  errorMsg.value = ''

  // 适度并发压缩（双 Worker 并发，提高处理吞吐同时避免页面掉帧）
  let compressCursor = 0
  let completedCompressCount = 0
  const compressWorker = async () => {
    while (compressCursor < tasks.value.length) {
      const idx = compressCursor++
      const t = tasks.value[idx]
      if (!t) continue
      t.status = 'processing'
      try {
        await processTaskFile(t)
        t.status = 'ready'
      } catch (err) {
        console.error('图片处理失败:', err)
        t.status = 'error'
        t.errorMsg = err instanceof Error ? err.message : '图片处理失败'
      } finally {
        completedCompressCount++
        processingIndex.value = completedCompressCount
      }
    }
  }
  const COMPRESS_CONCURRENCY = Math.min(2, tasks.value.length)
  await Promise.all(Array.from({ length: COMPRESS_CONCURRENCY }, compressWorker))
}

// 读取图片原始尺寸（原图直传时 canvas 压缩管线被跳过）
async function readImageSize(file: File): Promise<{ width: number; height: number }> {
  const bitmap = await createImageBitmap(file).catch(() => null)
  if (!bitmap) throw new Error('图片加载失败')
  const size = { width: bitmap.width, height: bitmap.height }
  bitmap.close()
  return size
}

// 释放任务预览的 objectURL，避免内存泄漏
function revokePreviews(): void {
  for (const t of tasks.value) {
    if (t.previewUrl) URL.revokeObjectURL(t.previewUrl)
  }
}

function clearAll(): void {
  revokePreviews()
  tasks.value = []
  rejectedFiles.value = []
  batchCompleted.value = false
  processingIndex.value = 0
  uploadIndex.value = 0
  errorMsg.value = ''
}

// 截图后 Ctrl+V 直接粘贴上传；剪贴板没有文件时不拦截默认行为
function onPaste(e: ClipboardEvent): void {
  if (uploading.value) return
  const dt = e.clipboardData
  if (!dt) return
  // files 为空时（如从网页复制图片）再扫 items 里 type 为 image/* 的条目
  let files = Array.from(dt.files || [])
  if (files.length === 0 && dt.items) {
    files = Array.from(dt.items)
      .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
      .map((item) => item.getAsFile())
      .filter((f): f is File => !!f)
  }
  if (files.length > 0) {
    e.preventDefault()
    // 粘贴的截图名字无意义（image.png 等），自动改成可读的 screenshot-时间戳
    const renamed = files.map((f) =>
      isMeaninglessName(f.name) ? new File([f], buildScreenshotName(), { type: f.type }) : f,
    )
    handleFiles(renamed)
  }
}

function dragHasFiles(e: DragEvent): boolean {
  return Array.from(e.dataTransfer?.types || []).includes('Files')
}

function onWindowDragEnter(e: DragEvent): void {
  if (uploading.value || !dragHasFiles(e)) return
  dragDepth++
  windowDragging.value = true
}

function onWindowDragOver(e: DragEvent): void {
  if (dragDepth > 0) e.preventDefault()
}

function onWindowDragLeave(_e: DragEvent): void {
  if (dragDepth === 0) return
  dragDepth = Math.max(0, dragDepth - 1)
  if (dragDepth === 0) windowDragging.value = false
}

async function onWindowDrop(e: DragEvent): Promise<void> {
  if (dragDepth === 0) return
  e.preventDefault()
  dragDepth = 0
  windowDragging.value = false
  isDragging.value = false
  if (uploading.value) return
  const list = await resolveDroppedFiles(e.dataTransfer)
  if (list.length > 0) {
    handleFiles(list)
  }
}

// 递归收集拖入文件夹里的所有文件（webkitGetAsEntry，Chrome/Edge/Safari 支持）
async function collectFilesFromEntries(items: DataTransferItemList): Promise<File[]> {
  const entries: FileSystemEntry[] = []
  for (const item of Array.from(items)) {
    const entry = item.webkitGetAsEntry?.()
    if (entry) entries.push(entry)
  }
  if (entries.length === 0) return []

  const files: File[] = []
  const walk = async (entry: FileSystemEntry): Promise<void> => {
    if (entry.isFile) {
      const fileEntry = entry as FileSystemFileEntry
      const file = await new Promise<File | null>((resolve) =>
        fileEntry.file(resolve, () => resolve(null)),
      )
      if (file) files.push(file)
    } else if (entry.isDirectory) {
      const reader = (entry as FileSystemDirectoryEntry).createReader()
      const children = await new Promise<FileSystemEntry[]>((resolve) => {
        const all: FileSystemEntry[] = []
        const readBatch = () =>
          reader.readEntries(
            (batch) => {
              if (batch.length === 0) return resolve(all)
              all.push(...batch)
              readBatch()
            },
            () => resolve(all),
          )
        readBatch()
      })
      for (const child of children) await walk(child)
    }
  }
  for (const entry of entries) await walk(entry)
  return files
}

// 拖拽入口统一解析：优先走 webkitGetAsEntry 递归（含文件夹拖入），
// 拿不到 entries（非 Chromium / 非文件来源）时回退到 dataTransfer.files
async function resolveDroppedFiles(dt: DataTransfer | null | undefined): Promise<File[]> {
  if (!dt) return []
  if (dt.items && dt.items.length > 0) {
    const fromEntries = await collectFilesFromEntries(dt.items)
    if (fromEntries.length > 0) return fromEntries
  }
  return dt.files ? Array.from(dt.files) : []
}

onMounted(() => {
  window.addEventListener('paste', onPaste)
  window.addEventListener('dragenter', onWindowDragEnter)
  window.addEventListener('dragover', onWindowDragOver)
  window.addEventListener('dragleave', onWindowDragLeave)
  window.addEventListener('drop', onWindowDrop)
})
onUnmounted(() => {
  window.removeEventListener('paste', onPaste)
  window.removeEventListener('dragenter', onWindowDragEnter)
  window.removeEventListener('dragover', onWindowDragOver)
  window.removeEventListener('dragleave', onWindowDragLeave)
  window.removeEventListener('drop', onWindowDrop)
  revokePreviews()
})

// 单张上传 + 入批量落库队列；失败仅把该任务标记为 error，由调用方决定是否继续
async function uploadSingle(t: UploadTask): Promise<void> {
  if (!t.file) return
  const limitBytes = effectiveId.value === 'cnb' ? CNB_MAX_BYTES : maxUploadMb.value * 1024 * 1024
  const limitText = effectiveId.value === 'cnb' ? 'CNB 仓库最大支持 5MB 图片' : `超过 ${maxUploadMb.value}MB 上限`

  // 体积上限校验：WebP（或单图）超限直接失败并通知用户；仅原图超限则降级只传 WebP
  if (t.file.size > limitBytes) {
    t.status = 'error'
    t.errorMsg =
      t.originalFile && t.originalFile.size > limitBytes
        ? `原图与压缩后的 WebP 均${limitText}`
        : limitText
    if (effectiveId.value === 'cnb') cnbOversizeCount.value++
    toast.error(`「${t.rawName}」${t.errorMsg}`)
    return
  }
  if (t.originalFile && t.originalFile.size > limitBytes) {
    const limitLabel = effectiveId.value === 'cnb' ? '5MB' : `${maxUploadMb.value}MB`
    const origMb = (t.originalFile.size / 1024 / 1024).toFixed(2)
    const webpMb = (t.file.size / 1024 / 1024).toFixed(2)
    const proceed = await requestDowngradeConfirm(
      `「${t.rawName}」原图超出 ${limitLabel} 上限`,
      `原图体积 ${origMb}MB 已超过 ${limitLabel} 限制，无法同时保存原图；压缩后的 WebP 为 ${webpMb}MB（未超限）。是否仅上传压缩后的 WebP？`,
    )
    if (!proceed) {
      t.status = 'error'
      t.errorMsg = `已取消上传（原图超过 ${limitLabel}）`
      return
    }
    t.originalFile = null
  }
  t.status = 'uploading'
  t.progress = 0

  // 秒传查重：本会话已传过相同内容时直接复用链接，跳过网络上传
  if (t.contentHash) {
    const hit = lookupHash(t.contentHash)
    if (hit) {
      t.progress = 100
      const uploadInfo: UploadInfo = {
        url: hit.url,
        urlOriginal: toCnbUrl(hit.url.replace('/api/img/', '/-/imgs/')),
        originalUrl: hit.originalUrl,
        originalSize: hit.originalSize,
        thumbnailUrl: hit.thumbnailUrl || '',
        name: t.rawName,
        size: hit.size,
        type: hit.type,
        compressionRatio: t.compressionRatio,
        width: t.width,
        height: t.height,
        hasThumbnail: !!hit.thumbnailUrl,
        thumbnailWidth: t.thumbnailWidth,
        thumbnailHeight: t.thumbnailHeight,
        thumbnailSize: t.thumbnailSize,
        recordId: hit.recordId,
      }
      emit('update:uploadInfo', uploadInfo)
      t.status = 'success'
      return
    }
  }

  try {
    const formData = new FormData()
    formData.append('file', t.file)
    // 本机上传目标（顶栏下拉选择；服务端校验存在性，缺省走站点默认）
    formData.append('storage', effectiveId.value)
    // 配额前置校验：当前桶设了空间且累计将超 → 直接标记失败（服务端在上传接口仍会强制校验兜底）
    const quota = storages.value.find((s) => s.id === effectiveId.value)?.quotaBytes ?? null
    if (quota) {
      const used = liveStats.value?.byStorage?.[effectiveId.value]?.size ?? 0
      if (used + t.file.size > quota) {
        t.status = 'error'
        t.errorMsg = '存储空间已满，无法上传'
        toast.error('当前存储桶空间已满，无法继续上传；请清理图片或调大配额')
        return
      }
      if (t.originalFile && used + t.file.size + t.originalFile.size > quota) {
        const proceed = await requestDowngradeConfirm(
          `「${t.rawName}」存储空间不足以双份保存`,
          `当前存储桶剩余空间不足以同时保存原图与 WebP，是否仅上传压缩后的 WebP？`,
        )
        if (!proceed) {
          t.status = 'error'
          t.errorMsg = '已取消上传（空间不足以双份保存）'
          return
        }
        t.originalFile = null
      }
    }
    if (props.generateThumbnail && t.thumbnailFile) {
      formData.append('thumbnail', t.thumbnailFile)
    }

    const { data } = await axios.post<UploadResponse>('/upload/img', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (e: AxiosProgressEvent) => {
        if (e.total) {
          // 双份上传时第一段占 70% 进度，第二段（原图）占 30%
          const ratio = t.originalFile ? 0.7 : 1
          t.progress = Math.round((e.loaded / e.total) * 100 * ratio)
        }
      },
      timeout: 60000,
    })

    if (data.code !== 0) {
      throw new Error(data.msg || '上传失败')
    }

    // 双份共存：压缩 WebP 上传成功后，追加上传原图；原图失败时降级仅保留 WebP 并提示用户
    let originalUrl: string | undefined
    let originalSize: number | undefined
    if (t.originalFile) {
      try {
        const origForm = new FormData()
        origForm.append('file', t.originalFile)
        origForm.append('storage', effectiveId.value)
        const { data: origRes } = await axios.post<UploadResponse>('/upload/img', origForm, {
          headers: { 'Content-Type': 'multipart/form-data' },
          onUploadProgress: (e: AxiosProgressEvent) => {
            if (e.total) {
              t.progress = 70 + Math.round((e.loaded / e.total) * 30)
            }
          },
          timeout: 60000,
        })
        if (origRes.code !== 0) throw new Error(origRes.msg || '原图上传失败')
        originalUrl = origRes.data.url
        originalSize = t.originalFile.size
      } catch (origErr) {
        const msg = origErr instanceof Error ? origErr.message : '原图上传失败'
        toast.warning(`「${t.rawName}」${msg}，已降级仅保留压缩后的 WebP`)
      }
    }
    t.progress = 100

    const thumbnailUrl = data.data.thumbnailUrl || ''
    const recordId = crypto.randomUUID()
    const uploadInfo: UploadInfo = {
      url: data.data.url,
      urlOriginal: toCnbUrl(data.data?.assets?.path),
      originalUrl,
      originalSize,
      thumbnailUrl: thumbnailUrl,
      thumbnailOriginalUrl: toCnbUrl(data.data?.thumbnailAssets?.path),
      name: t.rawName,
      size: t.file.size,
      type: t.file.type,
      compressionRatio: t.compressionRatio,
      width: t.width,
      height: t.height,
      hasThumbnail: props.generateThumbnail,
      thumbnailWidth: t.thumbnailWidth,
      thumbnailHeight: t.thumbnailHeight,
      thumbnailSize: t.thumbnailSize,
      recordId,
    }
    emit('update:uploadInfo', uploadInfo)
    t.status = 'success'

    // 登记秒传缓存：同内容再传直接命中
    if (t.contentHash) {
      rememberHash(t.contentHash, {
        url: data.data.url,
        originalUrl,
        originalSize,
        thumbnailUrl: thumbnailUrl || undefined,
        recordId,
        name: t.rawName,
        size: t.file.size,
        type: t.file.type,
        createdAt: Date.now(),
      })
    }

    // 落库改为批量：上传成功先入队列，startUpload 批次结束后一次 POST /image-records
    // { records: [...] }（50 条/批），请求数从 N 降到 N/50，也不再逐张触发 KV 限流
    recordQueue.push({
      id: recordId,
      name: t.rawName,
      url: data.data.url,
      originalUrl,
      originalSize,
      thumbnailUrl: thumbnailUrl || undefined,
      size: t.file.size,
      type: t.file.type,
      createdAt: Date.now(),
      width: t.width,
      height: t.height,
    })
  } catch (err) {
    console.error(err)
    const error = err as { response?: { data?: { error?: string; msg?: string } }; message?: string }
    t.status = 'error'
    t.errorMsg = error.response?.data?.error || error.response?.data?.msg || error.message || '上传失败'
    errorMsg.value = `「${t.rawName}」${t.errorMsg}`
  }
}

// 本批上传成功的记录队列：批次结束统一落库
const recordQueue: PendingRecord[] = []

// 批量落库：50 条/批对齐服务端上限；失败部分入本地补写队列（孤儿兜底）
async function flushRecordQueue(): Promise<void> {
  if (recordQueue.length === 0) return
  const batches: PendingRecord[][] = []
  for (let i = 0; i < recordQueue.length; i += BATCH_FLUSH_SIZE) {
    batches.push(recordQueue.slice(i, i + BATCH_FLUSH_SIZE))
  }
  recordQueue.length = 0
  let failed: PendingRecord[] = []
  for (const batch of batches) {
    try {
      const { data } = await axios.post('/image-records', { records: batch }, { baseURL: '' })
      if (data.code !== 0) failed = failed.concat(batch)
    } catch {
      failed = failed.concat(batch)
    }
  }
  if (failed.length > 0) {
    console.error('保存上传记录失败:', failed.length, '条')
    for (const record of failed) enqueuePendingRecord(record)
    toast.warning(
      failed.length === 1 && failed[0]
        ? `「${failed[0].name}」已上传，但链接记录保存失败，稍后打开图片列表时会自动补写`
        : `${failed.length} 条链接记录保存失败，稍后打开图片列表时会自动补写`,
    )
  }
}

// 失败重试：压缩未完成的先补压缩，随后仅重传这一张
async function retryTask(t: UploadTask): Promise<void> {
  if (uploading.value || t.status !== 'error') return
  try {
    if (!t.file) {
      // 压缩未完成的先补压缩：走与主流程同一管线（GIF/原图直传判断一致）
      t.status = 'processing'
      await processTaskFile(t)
    }
    errorMsg.value = ''
    await uploadSingle(t)
    // 重试成功同样要落库：否则记录滞留内存队列，刷新页面后源文件成无记录孤儿
    // （uploadSingle 内部会改写 t.status，这里取宽类型比较避免 TS 收窄误报）
    const statusAfterRetry: string = t.status
    if (statusAfterRetry === 'success') {
      await flushRecordQueue()
      useGlobalStats().refreshStats()
    }
    // 重试后整批全部成功：同样恢复顶部空状态，下方完成列表保留
    if (tasks.value.length > 0 && tasks.value.every((x) => x.status === 'success')) {
      batchCompleted.value = true
    }
  } catch (err) {
    console.error('图片处理失败:', err)
    t.status = 'error'
    t.errorMsg = err instanceof Error ? err.message : '图片处理失败'
  }
}

// 并发上传：同时传 CONCURRENCY 张，单张失败不中断批次
const CONCURRENCY = 3

// CNB 5MB 超限计数（批次内累计，收尾统一弹窗一次）
const cnbOversizeCount = ref(0)

async function startUpload(): Promise<void> {
  const pending = tasks.value.filter((t) => t.status === 'ready')
  if (pending.length === 0) {
    errorMsg.value = '请先选择文件'
    return
  }

  uploading.value = true
  errorMsg.value = ''
  cnbOversizeCount.value = 0

  let cursor = 0
  const total = tasks.value.length
  const worker = async () => {
    while (cursor < total) {
      const t = tasks.value[cursor++]
      if (!t || t.status !== 'ready' || !t.file) continue
      uploadIndex.value = total - pending.length + pending.filter((p) => p.status === 'uploading').length + 1
      await uploadSingle(t)
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, pending.length) }, worker))

  uploading.value = false

  // CNB 超限弹窗：仅 CNB 目标触发，其他存储桶不弹
  if (cnbOversizeCount.value > 0) {
    alertModal.value = {
      title: '超出 CNB 仓库限制',
      message: `CNB 仓库最大支持 5MB 图片！本次 ${cnbOversizeCount.value} 张图片压缩后仍超过 5MB，已停止上传。可切换到其他存储桶（顶栏下拉）或调低压缩质量后重试。`,
    }
    cnbOversizeCount.value = 0
  }

  const okCount = tasks.value.filter((t) => t.status === 'success').length
  const failCount = tasks.value.filter((t) => t.status === 'error').length
  uploading.value = false

  // 批次收尾：成功记录统一落库（批量 50 条/批），失败部分进本地补写队列
  await flushRecordQueue()
  // CNB 目标：实测张数来自官方资产清单（服务端 10 分钟缓存），上传后强制刷新让计数即时上涨
  if (okCount > 0 && effectiveId.value === 'cnb') {
    fetchUsage(true)
  }
  // 记录落库成功后静默对账统计，侧栏数字与最近上传以服务端为准
  if (recordQueue.length === 0) {
    const { refreshStats } = useGlobalStats()
    refreshStats()
  }

  if (failCount === 0) {
    toast.success(okCount > 1 ? `${okCount} 张图片全部上传成功` : '上传成功')
    // 整批成功：顶部拖拽区恢复空状态待下一批，下方任务列表（完成）保留展示
    batchCompleted.value = true
  } else if (okCount > 0) {
    toast.warning(`${okCount} 张成功，${failCount} 张失败`)
  } else {
    toast.error('上传失败')
  }
  emit('upload:finished')
}
</script>
