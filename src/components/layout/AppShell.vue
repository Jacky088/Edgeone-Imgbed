<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router'
import { computed, onMounted, ref } from 'vue'
import {
  CloudUpload,
  GalleryVertical,
  Settings,
  LogOut,
  Cloud,
  Github,
  Archive,
  Link2,
  Database,
  SearchCode,
  Info,
  ChevronDown,
  ChevronUp,
} from 'lucide-vue-next'
import ThemeToggle from '@/components/ThemeToggle.vue'
import BucketBadge from '@/components/BucketBadge.vue'
import AboutModal from '@/components/AboutModal.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import { useGlobalStats } from '@/composables/useGlobalStats'
import { useStorageUsage, cnbUsageErrorText } from '@/composables/useStorageUsage'

// S3 桶配额使用率（%）：>90 红、>80 橙的判定基准
const usagePct = (b: { usedBytes?: number; quotaBytes?: number | null }) =>
  b.quotaBytes ? Math.round(((b.usedBytes || 0) / b.quotaBytes) * 100) : 0

// 侧栏存储卡跟随当前上传目标（与顶栏下拉、首页统计卡一致）：
// CNB → 主块显示官方接口实测数据（徽章「实测」）；S3 桶 → 显示记录累计（徽章「累计」）；
// 未成为当前目标的后端折叠为下方次行
const effectiveBackend = computed(() => s3Backends.value.find((b) => b.id === effectiveId.value))
const otherS3Backends = computed(() => s3Backends.value.filter((b) => b.id !== effectiveId.value))
// CNB 折叠为次行时的展示数据（images 不可读时回退组织用量）
const cnbRowBytes = computed(
  () => cnbUsage.value?.images?.usedBytes ?? cnbUsage.value?.object?.usedBytes ?? 0,
)
const cnbRowCount = computed(() => globalStats.value?.byStorage?.cnb?.count ?? null)
import { useBucket } from '@/composables/useBucket'
import { startCloudSettingsSync } from '@/composables/useCloudSettingsSync'
import { formatCompactSize } from '@/utils/format'

const route = useRoute()
const router = useRouter()

// 关于项目弹窗（顶栏右上角入口）
const showAbout = ref(false)
// 侧栏插画卡片可由用户折叠，兼顾小屏笔记本高度
const hideIllustration = ref(typeof localStorage !== 'undefined' && localStorage.getItem('sidebar_art_hidden') === '1')
const toggleIllustration = () => {
  hideIllustration.value = !hideIllustration.value
  try {
    localStorage.setItem('sidebar_art_hidden', hideIllustration.value ? '1' : '0')
  } catch {}
}
// 全站统计与桶名由 AppShell 统一拉取：所有页面侧栏/顶栏一致，无需各页面传入
const { stats: globalStats, fetchStats } = useGlobalStats()
const { status: usageState, data: usageData, errorMsg: usageError, fetchUsage } = useStorageUsage()
const { fetchBucket, effectiveId } = useBucket()
onMounted(() => {
  fetchStats()
  fetchBucket()
  fetchUsage()
  // 站点设置云端同步：登录即拉取（覆盖本地），改动防抖回写，全设备一致
  startCloudSettingsSync()
})

// 回收站待处理数量角标（stats 全站共享，上传/删除后自动刷新）
const trashBadge = computed(() => {
  const n = globalStats.value?.trashed ?? 0
  return n > 0 ? (n > 99 ? '99+' : String(n)) : ''
})

// 回收站是图片列表的一种视图（/admin?view=trash），但作为一级导航项单独露出
const menu = computed(() => [
  { label: '上传图片', icon: CloudUpload, to: '/', active: route.name === 'home' },
  {
    label: '图片列表',
    icon: GalleryVertical,
    to: '/admin',
    active: route.name === 'admin' && route.query.view !== 'trash',
  },
  {
    label: '回收站',
    icon: Archive,
    to: { path: '/admin', query: { view: 'trash' } },
    active: route.name === 'admin' && route.query.view === 'trash',
    badge: trashBadge.value,
  },
  { label: '孤儿清理', icon: SearchCode, to: '/orphan', active: route.name === 'orphan' },
  { label: '我的设置', icon: Settings, to: '/settings', active: route.name === 'settings' },
])

// header 展示当前页面标题（大屏左侧品牌区已有站名，避免重复）
const pageTitle = computed(() => {
  if (route.name === 'admin' && route.query.view === 'trash') return '回收站'
  return menu.value.find((item) => item.active)?.label || 'CNB图床'
})

// 侧栏存储卡：CNB 来自官方接口实测（图片清单 + 组织用量/额度）；
// S3 桶为 ListObjectsV2 汇总（无配额概念，仅展示已用）。
// 读取失败时显示错误提示，可点击重试（refresh=1 绕过服务端 10 分钟缓存）。
const cnbUsage = computed(() => usageData.value?.cnb ?? null)
const cnbAvailable = computed(() => cnbUsage.value?.available === true)
const s3Backends = computed(() => usageData.value?.backends ?? [])
const usedBytes = computed(() => {
  const u = cnbUsage.value
  if (!u?.available) return 0
  return u.images?.usedBytes ?? (u.object?.usedBytes ?? 0) + (u.git?.usedBytes ?? 0)
})
// 张数用记录口径（与图片列表一致；实测清单含缩略图且 UUID 命名无法区分）
const usedCount = computed(() => {
  const n = globalStats.value?.byStorage?.cnb?.count
  return n ?? cnbUsage.value?.images?.count ?? null
})
const quotaBytes = computed(() => {
  const u = cnbUsage.value
  if (!u?.available) return 0
  return (u.object?.quotaBytes ?? 0) + (u.git?.quotaBytes ?? 0)
})
const quotaLabel = computed(() => (quotaBytes.value > 0 ? formatCompactSize(quotaBytes.value) : '未知'))
const quotaPct = computed(() =>
  quotaBytes.value > 0 ? Math.min(100, Math.round((usedBytes.value / quotaBytes.value) * 100)) : 0,
)

const logoutConfirmOpen = ref(false)
const handleLogout = () => {
  logoutConfirmOpen.value = true
}
const confirmLogout = () => {
  logoutConfirmOpen.value = false
  sessionStorage.removeItem('site_access_token')
  localStorage.removeItem('site_access_token')
  router.push('/login')
}
</script>

<template>
  <div class="app-bg relative min-h-dvh w-full overflow-x-hidden transition-colors duration-500">
    <div class="mx-auto flex min-h-dvh max-w-[1600px] gap-6 p-3 sm:p-5 lg:p-6">
      <!-- 左：导航侧栏卡片（桌面端常驻；窗口化窄屏与移动端收起为底部标签栏）
           卡片自然堆叠（品牌 / 导航 / 插画 / 存储），存储卡紧跟插画卡，不留空白 -->
      <aside class="hidden w-60 shrink-0 self-start flex-col gap-5 lg:flex xl:w-64">
        <!-- 品牌 -->
        <div class="flex items-center gap-3 px-2 pt-2">
          <div class="relative flex h-11 w-11 items-center justify-center rounded-2xl brand-gradient text-white shadow-lg shadow-indigo-500/25 ring-1 ring-white/20">
            <Cloud class="h-6 w-6" :stroke-width="2.5" />
            <div class="absolute inset-0 rounded-2xl bg-gradient-to-t from-black/10 to-transparent"></div>
          </div>
          <h1 class="text-xl font-black tracking-tight text-gray-900 dark:text-white">
            CNB图床
          </h1>
        </div>

        <!-- 导航 -->
        <nav class="card flex flex-col gap-1 p-3">
          <RouterLink
            v-for="item in menu"
            :key="item.label"
            :to="item.to"
            :aria-current="item.active ? 'page' : undefined"
            class="group flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium transition-all"
            :class="
              item.active
                ? 'bg-indigo-50 font-semibold text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300'
                : 'text-gray-600 hover:bg-gray-100/70 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-800/60 dark:hover:text-gray-100'
            "
          >
            <component
              :is="item.icon"
              class="h-[18px] w-[18px]"
              :class="item.active ? 'text-indigo-600 dark:text-indigo-300' : 'text-gray-400 group-hover:text-gray-600 dark:text-gray-500 dark:group-hover:text-gray-300'"
            />
            {{ item.label }}
            <span
              v-if="item.badge"
              class="ml-auto rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-amber-600 dark:bg-amber-500/20 dark:text-amber-300"
            >
              {{ item.badge }}
            </span>
            <span
              v-if="item.active"
              class="h-5 w-1 rounded-full bg-indigo-500 dark:bg-indigo-400"
              :class="item.badge ? 'ml-1.5' : 'ml-auto'"
            />
          </RouterLink>
        </nav>

        <!-- 插画卡：与目标图一致的云朵 + 浮动图片徽章 + 文案 + 徽章（支持折叠以优先展示存储空间） -->
        <div class="card relative overflow-hidden transition-all duration-300" :class="hideIllustration ? 'p-3' : 'p-5 text-center'">
          <div class="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-indigo-100/60 blur-2xl dark:bg-indigo-500/10" />
          <div class="pointer-events-none absolute -bottom-12 -left-10 h-32 w-32 rounded-full bg-violet-100/60 blur-2xl dark:bg-violet-500/10" />

          <!-- 折叠状态栏 / 折叠控制按钮 -->
          <div class="flex items-center justify-between" :class="hideIllustration ? '' : 'mb-2'">
            <span v-if="hideIllustration" class="text-xs font-semibold text-indigo-600 dark:text-indigo-300 truncate">
              EO & CNB 简易图床
            </span>
            <button
              @click="toggleIllustration"
              class="ml-auto flex h-6 w-6 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-800 dark:hover:text-gray-200"
              :title="hideIllustration ? '展开插画' : '折叠插画以凸显存储卡片'"
            >
              <component :is="hideIllustration ? ChevronDown : ChevronUp" class="h-3.5 w-3.5" />
            </button>
          </div>

          <div v-show="!hideIllustration">
            <!-- 插画区：云朵 + 三张浮动照片 + 基座（对标目标图） -->
            <div class="relative mx-auto mb-2 h-40 select-none" aria-hidden="true">
              <!-- 星光 -->
              <div class="absolute left-[9%] top-1.5 h-2 w-2 rotate-45 rounded-[2px] bg-indigo-200 dark:bg-indigo-500/50" />
              <div class="absolute right-[15%] top-0 h-1.5 w-1.5 rotate-45 rounded-[1px] bg-violet-200 dark:bg-violet-500/50" />
              <!-- 主云朵 (应用微动效 animate-bob) -->
              <div class="animate-bob absolute left-1/2 top-2 h-12 w-32 -translate-x-1/2 rounded-full bg-gradient-to-br from-indigo-200 via-indigo-100 to-violet-200/80 dark:from-indigo-500/40 dark:via-indigo-500/25 dark:to-violet-500/25" />
              <div class="animate-bob absolute left-1/2 top-0.5 h-9 w-9 -translate-x-[54px] rounded-full bg-indigo-200 dark:bg-indigo-500/40" />
              <div class="animate-bob absolute left-1/2 top-1.5 h-7 w-7 translate-x-[32px] rounded-full bg-violet-200/90 dark:bg-violet-500/30" />
              <!-- 右上链接徽标 -->
              <div class="absolute right-[3%] top-7 flex h-8 w-8 items-center justify-center rounded-full bg-white shadow-md ring-1 ring-indigo-100 dark:bg-gray-800 dark:ring-gray-700">
                <Link2 class="h-4 w-4 text-indigo-400 dark:text-indigo-300" />
              </div>
              <!-- 左侧小方块 -->
              <div class="absolute left-[1%] top-[44px] h-4 w-4 rotate-12 rounded-[5px] bg-indigo-200/90 shadow-sm dark:bg-indigo-500/30" />
              <!-- 左照片 (应用错落浮动 animate-float-left) -->
              <div class="animate-float-left absolute bottom-10 left-[3%] w-[52px] -rotate-[8deg] rounded-md bg-white p-[3px] shadow-md ring-1 ring-indigo-100 dark:bg-gray-700 dark:ring-gray-600">
                <svg viewBox="0 0 48 56" class="block h-[48px] w-full rounded-[4px]" preserveAspectRatio="xMidYMid slice">
                  <defs>
                    <linearGradient id="sd-a" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stop-color="#c7d2fe" />
                      <stop offset="1" stop-color="#f5f3ff" />
                    </linearGradient>
                  </defs>
                  <rect width="48" height="56" fill="url(#sd-a)" />
                  <circle cx="35" cy="13" r="6" fill="#ffffff" opacity="0.95" />
                  <polygon points="0,42 15,20 29,42" fill="#a5b4fc" />
                  <polygon points="17,42 33,22 48,42" fill="#818cf8" />
                  <polygon points="0,42 48,42 48,56 0,56" fill="#6366f1" opacity="0.35" />
                </svg>
              </div>
              <!-- 中照片 (应用浮动 animate-float-mid) -->
              <div class="animate-float-mid absolute bottom-8 left-1/2 w-16 -translate-x-1/2 rounded-md bg-white p-[3px] shadow-lg ring-1 ring-indigo-100 dark:bg-gray-700 dark:ring-gray-600">
                <svg viewBox="0 0 56 64" class="block h-[58px] w-full rounded-[4px]" preserveAspectRatio="xMidYMid slice">
                  <defs>
                    <linearGradient id="sd-b" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stop-color="#ddd6fe" />
                      <stop offset="1" stop-color="#faf5ff" />
                    </linearGradient>
                  </defs>
                  <rect width="56" height="64" fill="url(#sd-b)" />
                  <circle cx="18" cy="16" r="7" fill="#ffffff" opacity="0.95" />
                  <polygon points="0,48 18,22 36,48" fill="#8b7cf6" />
                  <polygon points="22,48 40,26 58,48" fill="#7c6cf2" />
                  <polygon points="0,48 56,48 56,64 0,64" fill="#6d5ef0" opacity="0.3" />
                </svg>
              </div>
              <!-- 右照片 (应用错落浮动 animate-float-right) -->
              <div class="animate-float-right absolute bottom-10 right-[3%] w-[52px] rotate-[8deg] rounded-md bg-white p-[3px] shadow-md ring-1 ring-indigo-100 dark:bg-gray-700 dark:ring-gray-600">
                <svg viewBox="0 0 48 56" class="block h-[48px] w-full rounded-[4px]" preserveAspectRatio="xMidYMid slice">
                  <defs>
                    <linearGradient id="sd-c" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stop-color="#bae6fd" />
                      <stop offset="1" stop-color="#eef2ff" />
                    </linearGradient>
                  </defs>
                  <rect width="48" height="56" fill="url(#sd-c)" />
                  <circle cx="13" cy="14" r="5" fill="#ffffff" opacity="0.95" />
                  <polygon points="0,42 16,22 30,42" fill="#7dd3fc" />
                  <polygon points="18,42 33,24 48,42" fill="#60a5fa" />
                  <polygon points="0,42 48,42 48,56 0,56" fill="#4f8dfd" opacity="0.3" />
                </svg>
              </div>
              <!-- 基座 -->
              <div class="absolute bottom-0.5 left-1/2 h-6 w-36 -translate-x-1/2 rounded-[50%] bg-indigo-100 dark:bg-indigo-500/20" />
              <div class="absolute bottom-1.5 left-1/2 h-[18px] w-28 -translate-x-1/2 rounded-[50%] bg-indigo-200/70 dark:bg-indigo-500/25" />
              <div class="absolute bottom-2.5 left-1/2 h-2.5 w-16 -translate-x-1/2 rounded-[50%] bg-white shadow-[0_0_14px_rgba(129,140,248,0.9)] dark:bg-indigo-300/70" />
            </div>
            <p class="relative text-sm font-semibold leading-relaxed text-indigo-600 dark:text-indigo-300">
              基于 EO 和 CNB 对象存储<br />的简易图床服务
            </p>
            <div class="relative mt-3 flex items-center justify-center">
              <a
                href="https://github.com/Jacky088/Edgeone-Imgbed"
                target="_blank"
                rel="noopener noreferrer"
                title="在 GitHub 上查看项目"
                class="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-1 text-[11px] font-semibold text-gray-600 transition-colors hover:bg-gray-900 hover:text-white dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-white dark:hover:text-gray-900"
              >
                <Github class="h-3 w-3" />
                GitHub
              </a>
            </div>
          </div>
        </div>

        <!-- 存储卡：主块跟随当前上传目标；数据来源随目标不同（CNB=官方实测，S3=记录累计） -->
        <div class="card p-5">
          <div class="flex items-center gap-2 text-xs font-semibold text-gray-500 dark:text-gray-400">
            <Database class="h-4 w-4 text-gray-400 dark:text-gray-500" />
            存储空间
            <span
              v-if="usageState === 'ok'"
              :title="
                effectiveId === 'cnb'
                  ? '占用为 CNB 仓库图片总量之和，配额为 CNB 组织存储额度（官方接口实测）'
                  : '按上传记录累计统计（含回收站），配额为桶设置的空间配额'
              "
              class="ml-auto rounded-full px-1.5 py-0.5 text-[10px] font-semibold"
              :class="
                effectiveId === 'cnb'
                  ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300'
                  : 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300'
              "
            >
              {{ effectiveId === 'cnb' ? '实测' : '累计' }}
            </span>
          </div>

          <!-- 当前目标 = CNB：官方接口实测的图片总量 / 组织配额 -->
          <template v-if="usageState === 'ok' && effectiveId === 'cnb' && cnbAvailable">
            <p class="mt-1.5 text-center text-[15px] font-bold tabular-nums text-gray-900 dark:text-white">
              {{ formatCompactSize(usedBytes) }}
              <span class="font-semibold text-gray-400 dark:text-gray-500">/ {{ quotaLabel }}</span>
            </p>
            <p v-if="usedCount !== null" class="mt-0.5 text-center text-[11px] font-semibold text-gray-400 dark:text-gray-500">
              共 {{ usedCount }} 张图片
            </p>
            <p
              v-if="cnbUsage?.images === null"
              class="mt-1 text-center text-[11px] font-semibold text-amber-600 dark:text-amber-400"
              :title="usageError || '访问令牌缺少 repo-manage:r 权限'"
            >
              图片总量不可读，已改用组织用量
            </p>
          </template>

          <!-- 当前目标 = S3 桶：记录累计用量 / 桶配额 -->
          <template v-else-if="usageState === 'ok' && effectiveId !== 'cnb'">
            <template v-if="effectiveBackend">
              <p
                class="mt-1.5 text-center text-[15px] font-bold tabular-nums"
                :class="usagePct(effectiveBackend) >= 90 ? 'text-red-500 dark:text-red-400' : usagePct(effectiveBackend) >= 80 ? 'text-amber-600 dark:text-amber-400' : 'text-gray-900 dark:text-white'"
              >
                {{ formatCompactSize(effectiveBackend.usedBytes || 0) }}
                <span class="font-semibold text-gray-400 dark:text-gray-500">
                  / {{ effectiveBackend.quotaBytes ? formatCompactSize(effectiveBackend.quotaBytes) : '♾️' }}
                </span>
              </p>
              <p class="mt-0.5 text-center text-[11px] font-semibold text-gray-400 dark:text-gray-500">
                共 {{ effectiveBackend.count ?? 0 }} 张图片
              </p>
            </template>
            <p v-else class="mt-1.5 text-center text-[11px] font-semibold text-amber-600 dark:text-amber-400">
              该桶用量数据暂不可用，请刷新重试
            </p>
          </template>

          <!-- 当前目标 = CNB 但官方接口降级：显示原因 -->
          <p
            v-else-if="usageState === 'ok'"
            class="mt-1.5 text-center text-[11px] font-semibold leading-relaxed text-amber-600 dark:text-amber-400"
            :title="cnbUsageErrorText(cnbUsage)"
          >
            {{ cnbUsageErrorText(cnbUsage) }}
          </p>

          <!-- 读取失败：错误提示 + 点击重试（refresh=1 绕过服务端缓存） -->
          <button
            v-else-if="usageState === 'error'"
            @click="fetchUsage(true)"
            class="mt-1.5 block w-full text-center text-xs font-semibold text-red-500 transition-colors hover:text-red-600 dark:text-red-400"
            :title="usageError"
          >
            {{ usageError }}，点击重试
          </button>
          <p v-else class="mt-1.5 text-center text-[15px] font-bold text-gray-300 dark:text-gray-600">读取中…</p>

          <!-- 进度条 + 百分比：CNB 用组织配额，S3 用桶配额（>80% 橙 / >90% 红） -->
          <div
            v-if="usageState === 'ok' && effectiveId === 'cnb' && cnbAvailable"
            class="mt-2 h-[7px] overflow-hidden rounded-full bg-indigo-50 dark:bg-gray-800"
            role="progressbar"
            :aria-valuenow="quotaPct"
            aria-valuemin="0"
            aria-valuemax="100"
            :aria-label="`存储已用 ${quotaPct}%`"
          >
            <div
              class="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-500"
              :style="{ width: `${quotaPct}%` }"
            />
          </div>
          <p v-if="usageState === 'ok' && effectiveId === 'cnb' && cnbAvailable" class="mt-1 text-right text-[11px] font-semibold tabular-nums text-gray-400 dark:text-gray-500">
            {{ quotaPct }}%
          </p>
          <template v-if="usageState === 'ok' && effectiveId !== 'cnb' && effectiveBackend?.quotaBytes">
            <div class="mt-2 h-[7px] overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800" role="progressbar" :aria-valuenow="usagePct(effectiveBackend)" aria-valuemin="0" aria-valuemax="100" :aria-label="`存储已用 ${usagePct(effectiveBackend)}%`">
              <div
                class="h-full rounded-full transition-all duration-500"
                :class="usagePct(effectiveBackend) >= 90 ? 'bg-red-500' : usagePct(effectiveBackend) >= 80 ? 'bg-amber-500' : 'bg-gradient-to-r from-indigo-500 to-violet-500'"
                :style="{ width: `${Math.min(100, usagePct(effectiveBackend))}%` }"
              />
            </div>
            <p class="mt-1 text-right text-[11px] font-semibold tabular-nums text-gray-400 dark:text-gray-500">
              {{ usagePct(effectiveBackend) }}%
            </p>
          </template>

          <!-- 其余后端折叠为次行（当前目标是 S3 时 CNB 也降为次行） -->
          <div
            v-if="usageState === 'ok' && (effectiveId !== 'cnb' || otherS3Backends.length > 0)"
            class="mt-3 flex flex-col gap-2.5 border-t border-gray-100 pt-3 dark:border-gray-800"
          >
            <!-- CNB 次行 -->
            <div v-if="effectiveId !== 'cnb'" class="flex items-center justify-between gap-2 text-[11px]">
              <span class="min-w-0 truncate font-semibold text-gray-600 dark:text-gray-300">CNB 对象存储</span>
              <span
                v-if="cnbAvailable"
                class="shrink-0 tabular-nums text-gray-400 dark:text-gray-500"
                title="CNB 仓库图片总量（官方接口实测）"
              >
                {{ formatCompactSize(cnbRowBytes) }}<template v-if="cnbRowCount !== null"> · {{ cnbRowCount }} 张</template>
              </span>
              <span
                v-else
                class="shrink-0 font-semibold text-amber-600 dark:text-amber-400"
                :title="cnbUsageErrorText(cnbUsage)"
              >
                {{ cnbUsageErrorText(cnbUsage) }}
              </span>
            </div>
            <!-- 其他 S3 桶行 -->
            <div v-for="b in otherS3Backends" :key="b.id">
              <div class="flex items-center justify-between gap-2 text-[11px]">
                <span class="min-w-0 truncate font-semibold text-gray-600 dark:text-gray-300" :title="b.label">
                  {{ b.label }}
                </span>
                <span class="shrink-0 tabular-nums" :class="usagePct(b) >= 90 ? 'font-semibold text-red-500 dark:text-red-400' : usagePct(b) >= 80 ? 'font-semibold text-amber-600 dark:text-amber-400' : 'text-gray-400 dark:text-gray-500'">
                  <template v-if="b.quotaBytes">{{ formatCompactSize(b.usedBytes || 0) }} / {{ formatCompactSize(b.quotaBytes) }}</template>
                  <template v-else>{{ formatCompactSize(b.usedBytes || 0) }} <span title="未设配额">♾️</span></template>
                  <template v-if="b.count != null"> · {{ b.count }} 张</template>
                </span>
              </div>
              <div v-if="b.quotaBytes" class="mt-1 h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                <div
                  class="h-full rounded-full transition-all duration-500"
                  :class="usagePct(b) >= 90 ? 'bg-red-500' : usagePct(b) >= 80 ? 'bg-amber-500' : 'bg-gradient-to-r from-indigo-500 to-violet-500'"
                  :style="{ width: `${Math.min(100, usagePct(b))}%` }"
                />
              </div>
            </div>
          </div>
        </div>
      </aside>

      <!-- 右：主区域 -->
      <div class="flex min-w-0 flex-1 flex-col gap-4 sm:gap-5">
        <!-- 顶栏 -->
        <header class="card flex h-14 shrink-0 items-center justify-between gap-2 px-3 sm:h-16 sm:px-5">
          <div class="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <!-- 窄屏品牌（侧栏隐藏时露出） -->
            <div class="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl brand-gradient text-white shadow-lg shadow-indigo-500/25 ring-1 ring-white/20 lg:hidden">
              <Cloud class="h-5 w-5" :stroke-width="2.5" />
            </div>
            <!-- 页面标题：窄屏隐藏（底部标签栏已高亮当前页），给桶选择器让位 -->
            <span class="hidden truncate text-base font-bold tracking-tight text-gray-900 sm:inline sm:text-lg dark:text-white">{{ pageTitle }}</span>
          </div>

          <div class="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <BucketBadge />
            <ThemeToggle compact />
            <!-- 关于项目（与主题按钮同款图标风格，位于主题之后；ml-1 与主题按钮留出误点间隔） -->
            <button
              @click="showAbout = true"
              class="ml-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-gray-500 transition-all hover:bg-gray-100 hover:text-indigo-600 active:scale-95 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-indigo-300"
              title="关于项目"
            >
              <Info class="h-[18px] w-[18px]" />
            </button>
            <button
              @click="handleLogout"
              class="group relative flex h-9 w-9 items-center justify-center rounded-xl text-gray-600 transition-all hover:text-red-600 dark:text-gray-400 dark:hover:text-red-400 sm:w-auto sm:px-3 sm:text-sm sm:font-medium"
              title="退出登录"
            >
              <span class="absolute inset-0 rounded-xl bg-red-50 opacity-0 transition-opacity group-hover:opacity-100 dark:bg-red-900/10"></span>
              <LogOut class="relative h-4 w-4" />
              <span class="relative ml-1.5 hidden font-medium md:inline">退出</span>
            </button>
          </div>
        </header>

        <!-- 主内容（自然页面滚动；窗口化/移动端都不再锁死视口高） -->
        <main class="min-w-0 flex-1 pb-24 lg:pb-8">
          <slot />
        </main>

        <!-- 移动 / 窄窗口底部标签栏（<1024px），大触控目标 + 安全区 -->
        <nav class="card fixed inset-x-3 bottom-3 z-40 flex shrink-0 items-stretch lg:hidden" style="padding-bottom: env(safe-area-inset-bottom)">
          <RouterLink
            v-for="item in menu"
            :key="item.label"
            :to="item.to"
            :aria-current="item.active ? 'page' : undefined"
            class="flex flex-1 flex-col items-center justify-center gap-1 py-2 transition-colors"
            :class="
              item.active
                ? 'text-indigo-600 dark:text-indigo-300'
                : 'text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200'
            "
          >
            <span
              class="relative flex h-8 w-16 items-center justify-center rounded-full transition-colors"
              :class="item.active ? 'bg-indigo-500/15 dark:bg-indigo-400/15' : ''"
            >
              <component :is="item.icon" class="h-6 w-6" :stroke-width="item.active ? 2.5 : 2" />
              <span
                v-if="item.badge"
                class="absolute right-2.5 top-0 min-w-4 rounded-full bg-amber-500 px-1 text-center text-[9px] font-bold leading-4 text-white shadow"
              >{{ item.badge }}</span>
            </span>
            <span class="text-[11px] font-medium">{{ item.label }}</span>
          </RouterLink>
        </nav>
      </div>

      <!-- 关于项目弹窗 -->
      <AboutModal :open="showAbout" @close="showAbout = false" />

      <!-- 退出登录二次确认 -->
      <ConfirmDialog
        :open="logoutConfirmOpen"
        title="确定退出登录？"
        description="将清除本设备保存的登录凭证，下次访问需要重新输入口令。"
        confirm-text="退出登录"
        tone="warning"
        @confirm="confirmLogout"
        @cancel="logoutConfirmOpen = false"
      />
    </div>
  </div>
</template>
