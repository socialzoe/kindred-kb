(() => {
  "use strict";

  const STORAGE_KEY = "kindred_kb_data_v1";
  const THEME_KEY = "kindred_kb_theme_v2";
  const VIEW_MODE_KEY = "kindred_kb_view_mode_v1";
  const MODAL_SIZE_KEY = "kindred_kb_modal_size_v1";
  const PAPER_STYLE_KEY = "kindred_kb_paper_v1";
  const SNOW_ACC_KEY = "kindred_kb_snow_acc_v1";
  const PET_CFG_KEY = "kindred_kb_pet_v1";
  const GH_CONFIG_KEY = "kindred_kb_gh_config_v1";
  const GH_SHA_KEY = "kindred_kb_gh_sha_v1";
  const IS_LOCAL_HOST =
    location.protocol === "file:" ||
    location.hostname === "localhost" ||
    location.hostname === "127.0.0.1";

  const MOOD_RUNE = {
    "灵感": "ᛇ",
    "思考": "ᛟ",
    "复盘": "ᚦ",
    "日常": "ᛒ"
  };

  // 萨米密文板三色体系（红-族群 / 蓝-自然 / 绿-灵魂）
  const GROUP_CONFIG = {
    red: {
      key: "red",
      label: "族群 · 猎手",
      rune: "ᚦ",
      img: "assets/foldartal-hunter.png"
    },
    blue: {
      key: "blue",
      label: "自然 · 冰原",
      rune: "ᛟ",
      img: "assets/foldartal-nest.png"
    },
    green: {
      key: "green",
      label: "灵魂 · 视相",
      rune: "ᛇ",
      img: "assets/foldartal-canopy.png"
    }
  };

  const CATEGORY_GROUP_MAP = {
    "项目复盘": "red",
    "踩坑指南": "red",
    "复盘": "red",
    "实战": "red",
    "运动健康": "red",
    "兴趣爱好": "red",
    "技术沉淀": "blue",
    "架构设计": "blue",
    "前端": "blue",
    "后端": "blue",
    "工程": "blue",
    "旅行见闻": "blue",
    "使用指南": "green",
    "工具效率": "green",
    "读书笔记": "green",
    "方法论": "green",
    "生活日常": "green",
    "读书观影": "green"
  };

  const DOMAIN_LABEL = {
    work: "工作学习",
    life: "生活"
  };

  const SCOPE_LABEL = {
    general: "通用知识",
    project: "工程知识"
  };

  function inferCardScope(card) {
    if (card && (card.scope === "general" || card.scope === "project")) return card.scope;
    return "general";
  }

  // 萨米密文板宣告祝词池（源自 PRTS 探索者的银凇止境/密文板研究 + 官方密文板原图）
  const FOLDARTAL_COUPLETS = {
    work: [
      { upper: "千秋一瞥风雪中", lower: "炽心越无垠", source: "银凇止境 · 远征铭文", img: "assets/foldartal-light.png" },
      { upper: "行于高处如星辰", lower: "俯瞰霜雪色", source: "自然 · 乔木", img: "assets/foldartal-canopy.png" },
      { upper: "地上炬火借白日", lower: "照临寒冬夜", source: "灵魂 · 光芒", img: "assets/foldartal-light.png" },
      { upper: "卜问天地通万灵", lower: "寻求我去路", source: "族群 · 雪祀", img: "assets/foldartal-eye.png" },
      { upper: "昼登树梢暮瞭望", lower: "执火守族士", source: "自然 · 巡视", img: "assets/foldartal-nest.png" },
      { upper: "引弓捕影风声切", lower: "逐猎无终日", source: "族群 · 猎手", img: "assets/foldartal-hunter.png" }
    ],
    life: [
      { upper: "拣木拾枝寻荫庇", lower: "檐下无寒风", source: "自然 · 筑巢", img: "assets/foldartal-nest.png" },
      { upper: "合眼匍匐入梦乡", lower: "暂离此间事", source: "自然 · 歇息", img: "assets/foldartal-respite.png" },
      { upper: "食粮满篮水满罐", lower: "今生复何求", source: "灵魂 · 满足", img: "assets/foldartal-canopy.png" },
      { upper: "拂雪穿林离族树", lower: "眷恋更难行", source: "自然 · 迁徙", img: "assets/foldartal-eye.png" },
      { upper: "千秋一瞥风雪中", lower: "炽心越无垠", source: "银凇止境 · 远征铭文", img: "assets/foldartal-light.png" }
    ]
  };

  const LIFE_KEYWORD_RE = /生活|日常|读书|观影|电影|旅行|美食|运动|健康|兴趣|爱好|情感|家庭|音乐|摄影/;

  function inferCardDomain(card) {
    if (card && (card.domain === "work" || card.domain === "life")) return card.domain;
    const text = [card?.category || "", ...(card?.tags || [])].join(" ");
    return LIFE_KEYWORD_RE.test(text) ? "life" : "work";
  }

  function inferEssayDomain(essay) {
    if (essay && (essay.domain === "work" || essay.domain === "life")) return essay.domain;
    if (essay?.mood === "日常") return "life";
    const text = [essay?.title || "", ...(essay?.tags || [])].join(" ");
    return LIFE_KEYWORD_RE.test(text) ? "life" : "work";
  }

  function getCategoryGroup(category) {
    const name = (category || "未分类").trim();
    if (CATEGORY_GROUP_MAP[name]) {
      return GROUP_CONFIG[CATEGORY_GROUP_MAP[name]];
    }
    const keys = ["red", "blue", "green"];
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
    }
    return GROUP_CONFIG[keys[hash % keys.length]];
  }

  // ==================== 状态管理 ====================
  const state = {
    domain: "work", // 'work' | 'life'
    view: "knowledge", // 'knowledge' | 'essays'
    viewMode: localStorage.getItem(VIEW_MODE_KEY) === "grid" ? "grid" : "stack",
    expandedCategory: null, // 堆叠模式下展开的分类名
    selectedScope: "all", // 'all' | 'general' | 'project'
    search: "",
    selectedCategory: "全部",
    onlyPinned: false,
    sortBy: "updated",
    selectedMood: "全部",
    composerMood: "灵感",
    activeCardId: null,
    draftCard: null,
    isEditingCard: false,
    editingEssayId: null,
    promotingEssayId: null,
    ghConfig: loadGhConfig(),
    remoteSha: localStorage.getItem(GH_SHA_KEY) || null,
    syncState: "local", // 'local' | 'syncing' | 'synced' | 'error'
    lastSyncedAt: null,
    syncInFlight: false,
    pendingPush: false,
    data: loadData()
  };

  function normalizeData(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const deleted = src.deletedIds && typeof src.deletedIds === "object" ? src.deletedIds : {};
    const cards = (Array.isArray(src.cards) ? src.cards : []).map(c => ({
      ...c,
      domain: inferCardDomain(c),
      scope: inferCardScope(c)
    }));
    const essays = (Array.isArray(src.essays) ? src.essays : []).map(e => ({
      ...e,
      domain: inferEssayDomain(e)
    }));
    return {
      cards,
      essays,
      deletedIds: {
        cards: Array.isArray(deleted.cards) ? deleted.cards.slice(-200) : [],
        essays: Array.isArray(deleted.essays) ? deleted.essays.slice(-200) : []
      }
    };
  }

  function cloneDefaultData() {
    return normalizeData(JSON.parse(JSON.stringify(window.KINDRED_DEFAULT_DATA || { cards: [], essays: [] })));
  }

  function loadGhConfig() {
    try {
      const raw = localStorage.getItem(GH_CONFIG_KEY);
      if (!raw) return null;
      const cfg = JSON.parse(raw);
      if (cfg && cfg.owner && cfg.repo && cfg.token) {
        return {
          owner: String(cfg.owner).trim(),
          repo: String(cfg.repo).trim(),
          branch: String(cfg.branch || "main").trim(),
          path: String(cfg.path || "kindred-data.json").trim().replace(/^\/+/, ""),
          token: String(cfg.token).trim()
        };
      }
      return null;
    } catch {
      return null;
    }
  }

  function saveGhConfig(cfg) {
    state.ghConfig = cfg;
    if (cfg) {
      localStorage.setItem(GH_CONFIG_KEY, JSON.stringify(cfg));
    } else {
      localStorage.removeItem(GH_CONFIG_KEY);
    }
  }

  function setRemoteSha(sha) {
    state.remoteSha = sha || null;
    if (sha) {
      localStorage.setItem(GH_SHA_KEY, sha);
    } else {
      localStorage.removeItem(GH_SHA_KEY);
    }
  }

  function loadData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const defaults = cloneDefaultData();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(defaults));
        return defaults;
      }
      return normalizeData(JSON.parse(raw));
    } catch (err) {
      console.error("Failed to load local data:", err);
      return cloneDefaultData();
    }
  }

  function saveLocalCache() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
    } catch (err) {
      showToast("保存失败：浏览器本地存储空间可能已满");
    }
  }

  function saveData() {
    saveLocalCache();
    if (state.ghConfig) {
      scheduleGitHubPush();
    }
  }

  // ==================== GitHub 私有仓库同步引擎 ====================
  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let binary = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  function base64ToUtf8(b64) {
    const clean = String(b64 || "").replace(/\s+/g, "");
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder("utf-8").decode(bytes);
  }

  function getGhHeaders(token) {
    return {
      "Accept": "application/vnd.github+json",
      "Authorization": `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28"
    };
  }

  function buildGhContentsUrl(cfg, withRef = false) {
    const encodedPath = cfg.path.split("/").map(encodeURIComponent).join("/");
    const base = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${encodedPath}`;
    return withRef ? `${base}?ref=${encodeURIComponent(cfg.branch)}` : base;
  }

  function updateSyncUi(status, textOverride = null) {
    state.syncState = status;
    if (!els.btnSyncStatus) return;

    els.btnSyncStatus.classList.remove("synced", "syncing", "error", "local");
    els.btnSyncStatus.classList.add(status);

    const labelMap = {
      local: "本地模式",
      syncing: "同步中...",
      synced: "已同步",
      error: "同步失败"
    };
    els.syncText.textContent = textOverride || labelMap[status] || "本地模式";

    // 更新数据弹窗内的同步概览
    if (state.ghConfig) {
      els.syncSummaryBadge.textContent = status === "synced" ? "已连接" : (status === "syncing" ? "同步中" : "连接异常");
      const timePart = state.lastSyncedAt ? ` · 上次同步 ${formatDate(state.lastSyncedAt, true)}` : "";
      els.syncSummaryMeta.textContent = `${state.ghConfig.owner}/${state.ghConfig.repo} (${state.ghConfig.branch}) / ${state.ghConfig.path}${timePart}`;
      els.btnPullNow.disabled = false;
      els.btnPushNow.disabled = false;
      els.btnLockLogout.classList.remove("hidden");
    } else {
      els.syncSummaryBadge.textContent = "未连接";
      els.syncSummaryMeta.textContent = "尚未配置 GitHub 私有仓库，当前数据仅保存在此浏览器。";
      els.btnPullNow.disabled = true;
      els.btnPushNow.disabled = true;
      els.btnLockLogout.classList.add("hidden");
    }
  }

  function mergeCollections(remoteItems, localItems, deletedSet) {
    const map = new Map();
    const put = (item) => {
      if (!item || !item.id || deletedSet.has(item.id)) return;
      const existing = map.get(item.id);
      if (!existing) {
        map.set(item.id, item);
        return;
      }
      const tNew = new Date(item.updatedAt || item.createdAt || 0).getTime();
      const tOld = new Date(existing.updatedAt || existing.createdAt || 0).getTime();
      if (tNew >= tOld) map.set(item.id, item);
    };
    (remoteItems || []).forEach(put);
    (localItems || []).forEach(put);
    return Array.from(map.values());
  }

  function mergeDatasets(remoteRaw, localRaw) {
    const remote = normalizeData(remoteRaw);
    const local = normalizeData(localRaw);
    const deletedCards = new Set([...remote.deletedIds.cards, ...local.deletedIds.cards]);
    const deletedEssays = new Set([...remote.deletedIds.essays, ...local.deletedIds.essays]);

    return {
      cards: mergeCollections(remote.cards, local.cards, deletedCards),
      essays: mergeCollections(remote.essays, local.essays, deletedEssays),
      deletedIds: {
        cards: Array.from(deletedCards).slice(-200),
        essays: Array.from(deletedEssays).slice(-200)
      }
    };
  }

  async function fetchRemoteFile(cfg) {
    const res = await fetch(buildGhContentsUrl(cfg, true), {
      method: "GET",
      headers: getGhHeaders(cfg.token),
      cache: "no-store"
    });

    if (res.status === 200) {
      const json = await res.json();
      const contentStr = base64ToUtf8(json.content || "");
      const parsed = normalizeData(JSON.parse(contentStr));
      return { exists: true, sha: json.sha, data: parsed };
    }

    if (res.status === 404) {
      // 检查是仓库不存在/无权限，还是数据文件尚未创建
      const repoRes = await fetch(
        `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}`,
        { method: "GET", headers: getGhHeaders(cfg.token), cache: "no-store" }
      );
      if (repoRes.status === 200) {
        return { exists: false, sha: null, data: null };
      }
      if (repoRes.status === 401 || repoRes.status === 403) {
        throw Object.assign(new Error("Token 无效或缺少该私有仓库的读取权限"), { authError: true });
      }
      throw new Error(`未找到仓库 ${cfg.owner}/${cfg.repo}，请核对用户名、仓库名与 Token 权限`);
    }

    if (res.status === 401 || res.status === 403) {
      throw Object.assign(new Error("GitHub Token 校验失败或已过期，请重新填写"), { authError: true });
    }
    throw new Error(`拉取云端档案失败（HTTP ${res.status}）`);
  }

  async function putRemoteFile(cfg, dataObj, sha) {
    const body = {
      message: `chore(kindred): sync ${formatDate(new Date().toISOString(), true)}`,
      content: utf8ToBase64(JSON.stringify(dataObj, null, 2)),
      branch: cfg.branch
    };
    if (sha) body.sha = sha;

    return fetch(buildGhContentsUrl(cfg, false), {
      method: "PUT",
      headers: {
        ...getGhHeaders(cfg.token),
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body)
    });
  }

  async function pullFromGitHub(cfg = state.ghConfig, { silent = false } = {}) {
    if (!cfg) return;
    updateSyncUi("syncing", "拉取中...");
    try {
      const remote = await fetchRemoteFile(cfg);
      if (remote.exists) {
        state.data = remote.data;
        setRemoteSha(remote.sha);
        saveLocalCache();
        renderAll();
      } else {
        // 首次连接空仓库：把当前默认/本地数据推送为初始云端档案
        const createRes = await putRemoteFile(cfg, state.data, null);
        if (!createRes.ok) {
          throw new Error(`初始化云端文件失败（HTTP ${createRes.status}），请确认 Token 具备 Contents 写权限`);
        }
        const created = await createRes.json();
        setRemoteSha(created.content?.sha || null);
      }
      state.lastSyncedAt = new Date().toISOString();
      updateSyncUi("synced");
      if (!silent) showToast("已与 GitHub 云端同步最新密文");
      return true;
    } catch (err) {
      updateSyncUi("error");
      if (!silent) showToast(err.message || "云端拉取失败");
      throw err;
    }
  }

  function scheduleGitHubPush() {
    if (!state.ghConfig) return;
    if (state.syncInFlight) {
      state.pendingPush = true;
      return;
    }
    pushToGitHub();
  }

  async function pushToGitHub(manual = false) {
    const cfg = state.ghConfig;
    if (!cfg) return;

    state.syncInFlight = true;
    state.pendingPush = false;
    updateSyncUi("syncing", "同步中...");

    try {
      let res = await putRemoteFile(cfg, state.data, state.remoteSha);

      // 409/422 表示其他设备已更新过文件，自动拉取并合并后重试一次
      if (res.status === 409 || res.status === 422) {
        const latest = await fetchRemoteFile(cfg);
        if (latest.exists) {
          state.data = mergeDatasets(latest.data, state.data);
          setRemoteSha(latest.sha);
          saveLocalCache();
          renderAll();
          res = await putRemoteFile(cfg, state.data, state.remoteSha);
          if (res.ok) {
            const mergedJson = await res.json();
            setRemoteSha(mergedJson.content?.sha || state.remoteSha);
            state.lastSyncedAt = new Date().toISOString();
            updateSyncUi("synced");
            showToast("检测到其他设备更新，已自动合并并同步");
            return;
          }
        }
      }

      if (res.status === 401 || res.status === 403) {
        throw new Error("Token 权限不足或已过期，请在档案管理中重新配置");
      }
      if (!res.ok) {
        throw new Error(`云端保存失败（HTTP ${res.status}）`);
      }

      const json = await res.json();
      setRemoteSha(json.content?.sha || state.remoteSha);
      state.lastSyncedAt = new Date().toISOString();
      updateSyncUi("synced");
      if (manual) showToast("已推送最新档案至 GitHub");
      notifyPetEvent("sync");
    } catch (err) {
      console.error("GitHub push failed:", err);
      updateSyncUi("error");
      showToast(err.message || "云端同步失败，改动已暂存在本机");
    } finally {
      state.syncInFlight = false;
      if (state.pendingPush) {
        state.pendingPush = false;
        pushToGitHub();
      }
    }
  }

  const imageBlobUrlCache = new Map();
  const htmlEmbedCache = new Map(); // key -> { htmlText, blobUrl }
  let activeHtmlPreview = null;

  function arrayBufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  function compressImageBlob(file, maxDim = 1600, quality = 0.84) {
    return new Promise((resolve, reject) => {
      if (file.type === "image/gif" && file.size <= 3 * 1024 * 1024) {
        resolve({ blob: file, ext: "gif" });
        return;
      }
      const img = new Image();
      const objUrl = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(objUrl);
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);

        const preferPng = file.type === "image/png" && file.size <= 300 * 1024;
        const targetMime = preferPng ? "image/png" : "image/webp";
        canvas.toBlob((blob) => {
          if (blob) {
            const actualExt = blob.type === "image/png" ? "png" : (blob.type === "image/webp" ? "webp" : "jpg");
            resolve({ blob, ext: actualExt });
          } else {
            canvas.toBlob((jpegBlob) => {
              if (jpegBlob) resolve({ blob: jpegBlob, ext: "jpg" });
              else reject(new Error("图片压缩失败"));
            }, "image/jpeg", quality);
          }
        }, targetMime, quality);
      };
      img.onerror = () => {
        URL.revokeObjectURL(objUrl);
        reject(new Error("无法读取图片文件"));
      };
      img.src = objUrl;
    });
  }

  async function uploadImageFile(file) {
    if (!file || !file.type.startsWith("image/")) {
      throw new Error("请选择有效的图片文件");
    }
    const maxDim = state.ghConfig ? 1600 : 1200;
    const quality = state.ghConfig ? 0.84 : 0.78;
    const { blob, ext } = await compressImageBlob(file, maxDim, quality);
    const base64 = arrayBufferToBase64(await blob.arrayBuffer());

    if (!state.ghConfig) {
      return `data:${blob.type || "image/jpeg"};base64,${base64}`;
    }

    const cfg = state.ghConfig;
    const filename = `img-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}.${ext}`;
    const repoPath = `images/${filename}`;
    const encodedPath = repoPath.split("/").map(encodeURIComponent).join("/");
    const url = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${encodedPath}`;

    const res = await fetch(url, {
      method: "PUT",
      headers: {
        ...getGhHeaders(cfg.token),
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message: `chore(kindred): upload image ${filename}`,
        content: base64,
        branch: cfg.branch
      })
    });

    if (!res.ok) {
      throw new Error(`图片上传 GitHub 失败（HTTP ${res.status}）`);
    }

    // 预缓存本机 Blob URL，预览立即可见
    imageBlobUrlCache.set(repoPath, URL.createObjectURL(blob));
    return `gh-img://${repoPath}`;
  }

  function hydrateGitHubImages(container) {
    if (!container) return;
    const imgs = container.querySelectorAll("img[data-gh-img]");
    if (!imgs.length) return;

    imgs.forEach(async (img) => {
      const repoPath = img.getAttribute("data-gh-img");
      if (!repoPath) return;

      if (imageBlobUrlCache.has(repoPath)) {
        img.src = imageBlobUrlCache.get(repoPath);
        img.classList.remove("md-image-loading");
        return;
      }

      if (!state.ghConfig) {
        img.replaceWith(createImgErrorEl("未连接 GitHub 仓库，无法加载云端图片"));
        return;
      }

      try {
        const cfg = state.ghConfig;
        const encodedPath = repoPath.split("/").map(encodeURIComponent).join("/");
        const url = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${encodedPath}?ref=${encodeURIComponent(cfg.branch)}`;
        const res = await fetch(url, {
          method: "GET",
          headers: {
            "Accept": "application/vnd.github.raw+json",
            "Authorization": `Bearer ${cfg.token}`,
            "X-GitHub-Api-Version": "2022-11-28"
          }
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const blob = await res.blob();
        const objUrl = URL.createObjectURL(blob);
        imageBlobUrlCache.set(repoPath, objUrl);
        img.src = objUrl;
        img.classList.remove("md-image-loading");
      } catch (err) {
        console.error("Load private image failed:", repoPath, err);
        img.replaceWith(createImgErrorEl("图片加载失败，请检查网络或刷新重试"));
      }
    });
  }

  function createImgErrorEl(text) {
    const span = document.createElement("span");
    span.className = "md-image-error";
    span.textContent = text;
    return span;
  }

  function insertTextAtCursor(textarea, text) {
    const start = textarea.selectionStart ?? textarea.value.length;
    const end = textarea.selectionEnd ?? textarea.value.length;
    const before = textarea.value.slice(0, start);
    const after = textarea.value.slice(end);
    textarea.value = before + text + after;
    const pos = start + text.length;
    textarea.selectionStart = textarea.selectionEnd = pos;
    textarea.focus();
  }

  async function handleImageFilesForTextarea(files, textarea) {
    const imageFiles = Array.from(files || []).filter(f => f.type && f.type.startsWith("image/"));
    if (!imageFiles.length) return;

    showToast(`正在上传 ${imageFiles.length} 张图片...`);
    let successCount = 0;

    for (const file of imageFiles) {
      try {
        const imgUrl = await uploadImageFile(file);
        const alt = (file.name || "图片").replace(/\.[^.]+$/, "").replace(/[\[\]]/g, "");
        const needLeadingNewline = textarea.value && !textarea.value.endsWith("\n") && (textarea.selectionStart === textarea.value.length);
        insertTextAtCursor(textarea, `${needLeadingNewline ? "\n" : ""}![${alt}](${imgUrl})\n`);
        successCount++;
      } catch (err) {
        showToast(err.message || "图片上传失败");
      }
    }

    if (successCount > 0) {
      showToast(state.ghConfig ? `已上传 ${successCount} 张图片至云端` : `已插入 ${successCount} 张图片`);
    }
  }

  function htmlToMarkdown(html) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const body = doc.body;
    if (!body) return null;

    // 仅当剪贴板 HTML 确实包含富文本格式标签或数学公式时才转换，避免误伤纯代码/原始 Markdown 粘贴
    const hasRichTags = body.querySelector("h1, h2, h3, h4, h5, h6, strong, b, em, i, code, pre, ul, ol, li, blockquote, table, .katex, .katex-display, math");
    if (!hasRichTags) return null;

    // 移除不可见元素或装饰性 SVG 图标
    body.querySelectorAll("script, style, svg, button").forEach(el => el.remove());

    function walkChildren(el, ctx) {
      let out = "";
      el.childNodes.forEach(child => {
        out += walkNode(child, ctx);
      });
      return out;
    }

    function walkNode(node, ctx) {
      if (node.nodeType === Node.TEXT_NODE) {
        if (ctx.inPre) return node.nodeValue || "";
        return (node.nodeValue || "").replace(/\s+/g, " ");
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return "";

      const tag = node.tagName.toLowerCase();

      // 识别 KaTeX / MathML 公式，只提取唯一一份 LaTeX 源码，避免三倍重复文本
      if (node.classList?.contains("katex-display") || node.classList?.contains("katex") || tag === "math") {
        const ann = node.querySelector('annotation[encoding="application/x-tex"]') || node.querySelector("annotation");
        const tex = (ann?.textContent || "").trim();
        const isBlock = node.classList?.contains("katex-display") || node.getAttribute("display") === "block";
        if (tex) {
          return isBlock ? `\n\n$$\n${tex}\n$$\n\n` : `$${tex}$`;
        }
        // 没有 annotation 时的兜底：仅取 katex-html 避免重复
        const fallback = (node.querySelector(".katex-html")?.textContent || node.textContent || "").trim();
        return fallback ? (isBlock ? `\n\n${fallback}\n\n` : fallback) : "";
      }

      if (tag === "br") return "\n";
      if (tag === "hr") return "\n\n---\n\n";

      if (/^h[1-6]$/.test(tag)) {
        const level = Math.min(3, Number(tag[1]));
        const text = walkChildren(node, ctx).trim();
        return text ? `\n\n${"#".repeat(level)} ${text}\n\n` : "";
      }

      if (tag === "pre") {
        const codeEl = node.querySelector("code");
        const langMatch = (codeEl?.className || "").match(/language-([\w-]+)/);
        const lang = langMatch ? langMatch[1] : "";
        const raw = (codeEl ? codeEl.textContent : node.textContent || "").replace(/\n$/, "");
        return `\n\n\`\`\`${lang}\n${raw}\n\`\`\`\n\n`;
      }

      if (tag === "code") {
        if (ctx.inPre) return node.textContent || "";
        const txt = (node.textContent || "").trim();
        return txt ? `\`${txt}\`` : "";
      }

      if (tag === "strong" || tag === "b") {
        const raw = walkChildren(node, ctx);
        const trimmed = raw.trim();
        if (!trimmed) return "";
        const lead = /^\s/.test(raw) ? " " : "";
        const trail = /\s$/.test(raw) ? " " : "";
        return `${lead}**${trimmed}**${trail}`;
      }

      if (tag === "em" || tag === "i") {
        const raw = walkChildren(node, ctx);
        const trimmed = raw.trim();
        if (!trimmed) return "";
        const lead = /^\s/.test(raw) ? " " : "";
        const trail = /\s$/.test(raw) ? " " : "";
        return `${lead}*${trimmed}*${trail}`;
      }

      if (tag === "del" || tag === "s") {
        const trimmed = walkChildren(node, ctx).trim();
        return trimmed ? `~~${trimmed}~~` : "";
      }

      if (tag === "a") {
        const text = walkChildren(node, ctx).trim();
        const href = node.getAttribute("href") || "";
        if (!text) return "";
        if (/^https?:\/\//i.test(href)) return `[${text}](${href})`;
        // 本地 file:// 代码文件链接保留代码样式
        if (/^file:\/\//i.test(href) && !text.startsWith("`")) return `\`${text}\``;
        return text;
      }

      if (tag === "blockquote") {
        const inner = walkChildren(node, ctx).trim();
        if (!inner) return "";
        const quoted = inner.split("\n").map(l => `> ${l.trim()}`).join("\n");
        return `\n\n${quoted}\n\n`;
      }

      if (tag === "ul" || tag === "ol") {
        const depth = ctx.listDepth || 0;
        let idx = Number(node.getAttribute("start") || 1);
        const lines = [];
        Array.from(node.children).forEach(li => {
          if (li.tagName.toLowerCase() !== "li") return;
          const indent = "  ".repeat(depth);
          const prefix = tag === "ol" ? `${idx++}. ` : "- ";

          let mainText = "";
          let nestedBlocks = "";
          li.childNodes.forEach(child => {
            if (child.nodeType === Node.ELEMENT_NODE && /^(ul|ol)$/i.test(child.tagName)) {
              nestedBlocks += walkNode(child, { ...ctx, listDepth: depth + 1 });
            } else {
              mainText += walkNode(child, { ...ctx, listDepth: depth });
            }
          });

          const cleanMain = mainText.replace(/\n+/g, " ").trim();
          if (cleanMain) lines.push(`${indent}${prefix}${cleanMain}`);
          if (nestedBlocks.trim()) lines.push(nestedBlocks.replace(/^\n+|\n+$/g, ""));
        });
        const joined = lines.join("\n");
        return depth === 0 ? `\n\n${joined}\n\n` : `\n${joined}\n`;
      }

      if (tag === "table") {
        const rows = Array.from(node.querySelectorAll("tr")).map(tr =>
          Array.from(tr.children).map(cell =>
            walkChildren(cell, ctx).replace(/\n+/g, " ").replace(/\|/g, "\\|").trim()
          )
        ).filter(r => r.length > 0);
        if (!rows.length) return "";
        const colCount = Math.max(...rows.map(r => r.length));
        const padRow = (r) => `| ${Array.from({ length: colCount }, (_, i) => r[i] || "").join(" | ")} |`;
        const sep = `| ${Array.from({ length: colCount }, () => "---").join(" | ")} |`;
        const tableMd = [padRow(rows[0]), sep, ...rows.slice(1).map(padRow)].join("\n");
        return `\n\n${tableMd}\n\n`;
      }

      if (tag === "p" || tag === "div" || tag === "section" || tag === "article") {
        const inner = walkChildren(node, ctx).trim();
        return inner ? `\n\n${inner}\n\n` : "";
      }

      return walkChildren(node, ctx);
    }

    const md = walkChildren(body, { inPre: false, listDepth: 0 })
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    return md || null;
  }

  function bindTextareaImageDropAndPaste(textarea) {
    if (!textarea) return;
    textarea.addEventListener("paste", (e) => {
      const items = e.clipboardData?.items;
      if (items) {
        const files = [];
        for (const item of items) {
          if (item.kind === "file" && item.type.startsWith("image/")) {
            const f = item.getAsFile();
            if (f) files.push(f);
          }
        }
        if (files.length) {
          e.preventDefault();
          handleImageFilesForTextarea(files, textarea);
          return;
        }
      }

      // 从 Antigravity / 网页 / 文档复制富文本时，自动转为保留层级和格式的 Markdown
      const html = e.clipboardData?.getData("text/html");
      const plain = e.clipboardData?.getData("text/plain") || "";
      const looksLikeRawMarkdown = /(^|\n)\s*(#{1,6}\s+|```|[-*+]\s+\*\*|\d+\.\s+\*\*)/.test(plain);
      if (html && !looksLikeRawMarkdown) {
        const converted = htmlToMarkdown(html);
        if (converted) {
          e.preventDefault();
          insertTextAtCursor(textarea, converted);
          showToast("已自动保留排版并转为 Markdown");
        }
      }
    });

    textarea.addEventListener("dragover", (e) => {
      if (e.dataTransfer?.types?.includes("Files")) {
        e.preventDefault();
        textarea.classList.add("drag-over");
      }
    });

    textarea.addEventListener("dragleave", () => {
      textarea.classList.remove("drag-over");
    });

    textarea.addEventListener("drop", (e) => {
      textarea.classList.remove("drag-over");
      const files = Array.from(e.dataTransfer?.files || []);
      if (!files.length) return;
      const imgFiles = files.filter(f => f.type && f.type.startsWith("image/"));
      const htmlFiles = files.filter(f => /\.html?$/i.test(f.name || "") || f.type === "text/html");
      if (imgFiles.length || htmlFiles.length) {
        e.preventDefault();
        if (imgFiles.length) handleImageFilesForTextarea(imgFiles, textarea);
        if (htmlFiles.length) handleHtmlFilesForTextarea(htmlFiles, textarea);
      }
    });
  }

  async function uploadHtmlFile(file) {
    const htmlText = await file.text();
    const base64 = utf8ToBase64(htmlText);

    if (!state.ghConfig) {
      const dataUri = `data:text/html;base64,${base64}`;
      const blobUrl = URL.createObjectURL(new Blob([htmlText], { type: "text/html;charset=utf-8" }));
      htmlEmbedCache.set(dataUri, { htmlText, blobUrl });
      return dataUri;
    }

    const cfg = state.ghConfig;
    const filename = `embed-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}.html`;
    const repoPath = `embeds/${filename}`;
    const encodedPath = repoPath.split("/").map(encodeURIComponent).join("/");
    const url = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${encodedPath}`;

    const res = await fetch(url, {
      method: "PUT",
      headers: {
        ...getGhHeaders(cfg.token),
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message: `chore(kindred): upload html embed ${filename}`,
        content: base64,
        branch: cfg.branch
      })
    });

    if (!res.ok) {
      throw new Error(`HTML 文件上传失败（HTTP ${res.status}）`);
    }

    const uri = `gh-html://${repoPath}`;
    const blobUrl = URL.createObjectURL(new Blob([htmlText], { type: "text/html;charset=utf-8" }));
    htmlEmbedCache.set(uri, { htmlText, blobUrl });
    return uri;
  }

  async function handleHtmlFilesForTextarea(files, textarea) {
    const htmlFiles = Array.from(files || []).filter(f => /\.html?$/i.test(f.name || "") || f.type === "text/html");
    if (!htmlFiles.length) return;

    showToast(`正在上传 ${htmlFiles.length} 个 HTML 文件...`);
    let successCount = 0;

    for (const file of htmlFiles) {
      try {
        const uri = await uploadHtmlFile(file);
        const label = (file.name || "嵌入页面.html").replace(/[\[\]]/g, "");
        const needLeadingNewline = textarea.value && !textarea.value.endsWith("\n") && (textarea.selectionStart === textarea.value.length);
        insertTextAtCursor(textarea, `${needLeadingNewline ? "\n" : ""}@[${label}](${uri})\n`);
        successCount++;
      } catch (err) {
        showToast(err.message || "HTML 上传失败");
      }
    }

    if (successCount > 0) {
      showToast(state.ghConfig ? `已上传 ${successCount} 个 HTML 文件至云端` : `已嵌入 ${successCount} 个 HTML 文件`);
    }
  }

  async function loadHtmlEmbedSource(src) {
    if (htmlEmbedCache.has(src)) {
      return htmlEmbedCache.get(src);
    }

    if (src.startsWith("data:text/html;base64,")) {
      const htmlText = base64ToUtf8(src.slice("data:text/html;base64,".length));
      const blobUrl = URL.createObjectURL(new Blob([htmlText], { type: "text/html;charset=utf-8" }));
      const entry = { htmlText, blobUrl };
      htmlEmbedCache.set(src, entry);
      return entry;
    }

    if (src.startsWith("gh-html://")) {
      if (!state.ghConfig) {
        throw new Error("未连接 GitHub 仓库，无法加载云端 HTML");
      }
      const cfg = state.ghConfig;
      const repoPath = src.slice("gh-html://".length);
      const encodedPath = repoPath.split("/").map(encodeURIComponent).join("/");
      const url = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${encodedPath}?ref=${encodeURIComponent(cfg.branch)}`;
      const res = await fetch(url, {
        method: "GET",
        headers: {
          "Accept": "application/vnd.github.raw+json",
          "Authorization": `Bearer ${cfg.token}`,
          "X-GitHub-Api-Version": "2022-11-28"
        }
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const htmlText = await res.text();
      const blobUrl = URL.createObjectURL(new Blob([htmlText], { type: "text/html;charset=utf-8" }));
      const entry = { htmlText, blobUrl };
      htmlEmbedCache.set(src, entry);
      return entry;
    }

    throw new Error("不支持的 HTML 来源");
  }

  function hydrateGitHubEmbeds(container) {
    if (!container) return;
    const embeds = container.querySelectorAll(".md-html-embed[data-html-src]");
    if (!embeds.length) return;

    embeds.forEach(async (embedEl) => {
      const src = embedEl.getAttribute("data-html-src");
      const title = embedEl.getAttribute("data-html-title") || "嵌入页面.html";
      const statusEl = embedEl.querySelector(".md-html-status");
      if (!src || !statusEl) return;

      try {
        const entry = await loadHtmlEmbedSource(src);
        const iframe = document.createElement("iframe");
        iframe.className = "md-html-frame";
        iframe.setAttribute("sandbox", "allow-scripts allow-forms allow-popups allow-modals allow-downloads");
        iframe.title = title;
        iframe.srcdoc = entry.htmlText;
        statusEl.replaceWith(iframe);
      } catch (err) {
        console.error("Load HTML embed failed:", src, err);
        statusEl.textContent = err.message || "HTML 页面加载失败";
        statusEl.style.color = "var(--danger)";
      }
    });
  }

  function openHtmlPreviewModal(title, entry) {
    activeHtmlPreview = entry;
    els.htmlPreviewTitle.textContent = title || "嵌入页面";
    els.htmlPreviewFrame.srcdoc = entry.htmlText;
    els.htmlPreviewModal.classList.remove("hidden");
  }

  function closeHtmlPreviewModal() {
    els.htmlPreviewModal.classList.add("hidden");
    els.htmlPreviewFrame.srcdoc = "";
    activeHtmlPreview = null;
  }

  // ==================== 解锁屏控制 ====================
  function showAuthStatus(msg, isError = false) {
    if (!msg) {
      els.authStatus.classList.add("hidden");
      return;
    }
    els.authStatus.textContent = msg;
    els.authStatus.classList.toggle("error", isError);
    els.authStatus.classList.remove("hidden");
  }

  function openAuthGate(prefillFromConfig = true) {
    if (prefillFromConfig && state.ghConfig) {
      els.ghOwner.value = state.ghConfig.owner;
      els.ghRepo.value = state.ghConfig.repo;
      els.ghBranch.value = state.ghConfig.branch;
      els.ghPath.value = state.ghConfig.path;
      els.ghToken.value = state.ghConfig.token;
    }
    els.btnLocalOnly.classList.toggle("hidden", !IS_LOCAL_HOST);
    els.realmGate.classList.add("hidden");
    els.authGate.classList.remove("hidden");
    els.appShell.classList.add("locked");
  }

  function openRealmGate() {
    updateCounts();
    els.authGate.classList.add("hidden");
    els.appShell.classList.add("locked");
    els.realmGate.classList.remove("hidden");
    if (els.realmSyncHint) {
      els.realmSyncHint.textContent = state.ghConfig
        ? `已连接云端档案 · ${state.ghConfig.owner}/${state.ghConfig.repo}`
        : "当前为本机离线模式";
    }
  }

  let declarationTimer = null;

  function enterRealm(domain, withDeclaration = false) {
    state.domain = domain === "life" ? "life" : "work";
    state.selectedCategory = "全部";
    state.expandedCategory = null;
    state.selectedScope = "all";
    els.realmGate.classList.add("hidden");
    els.authGate.classList.add("hidden");
    els.appShell.classList.remove("locked");
    syncDomainUi();
    renderAll();

    if (withDeclaration && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      playDeclarationOverlay(state.domain);
    }
    notifyPetEvent(state.domain === "life" ? "life" : "work");
  }

  function playDeclarationOverlay(domain) {
    const overlay = els.declarationOverlay;
    if (!overlay) return;
    clearTimeout(declarationTimer);

    const pool = FOLDARTAL_COUPLETS[domain] || FOLDARTAL_COUPLETS.work;
    const item = pool[Math.floor(Math.random() * pool.length)];
    const groupKey = domain === "life" ? "green" : "blue";

    overlay.setAttribute("data-group", groupKey);
    if (els.declarationEmblem && item.img) {
      els.declarationEmblem.src = item.img;
    }
    els.declarationKicker.textContent = domain === "life" ? "ᛒ · 法玛谋篇 · 密文宣告" : "ᛟ · 艾塔布局 · 密文宣告";
    els.declarationUpper.textContent = item.upper;
    els.declarationLower.textContent = item.lower;
    els.declarationSource.textContent = `—— ${item.source} ——`;

    // 重置 CSS 动画以便每次进入都完整播放
    overlay.classList.remove("hidden", "leaving");
    const clone = els.declarationInner.cloneNode(true);
    els.declarationInner.replaceWith(clone);
    els.declarationInner = clone;
    els.declarationEmblem = document.getElementById("declaration-emblem");
    els.declarationKicker = document.getElementById("declaration-kicker");
    els.declarationUpper = document.getElementById("declaration-upper");
    els.declarationLower = document.getElementById("declaration-lower");
    els.declarationSource = document.getElementById("declaration-source");

    declarationTimer = setTimeout(() => {
      dismissDeclarationOverlay();
    }, 2400);
  }

  function dismissDeclarationOverlay() {
    clearTimeout(declarationTimer);
    const overlay = els.declarationOverlay;
    if (!overlay || overlay.classList.contains("hidden")) return;
    overlay.classList.add("leaving");
    setTimeout(() => {
      overlay.classList.add("hidden");
      overlay.classList.remove("leaving");
    }, 620);
  }

  function syncDomainUi() {
    els.btnRealmWork.classList.toggle("active", state.domain === "work");
    els.btnRealmLife.classList.toggle("active", state.domain === "life");
    if (els.brandRealmSub) {
      els.brandRealmSub.textContent = `银凇止境 · ${DOMAIN_LABEL[state.domain]}`;
    }
  }

  function unlockApp() {
    openRealmGate();
  }

  async function bootstrapAuth() {
    if (state.ghConfig) {
      openAuthGate(true);
      showAuthStatus("正在连接 GitHub 私有仓库并校验密文密钥...");
      els.btnAuthSubmit.disabled = true;
      try {
        await pullFromGitHub(state.ghConfig, { silent: true });
        showAuthStatus("");
        unlockApp();
      } catch (err) {
        if (err.authError) {
          showAuthStatus(err.message, true);
        } else if (state.remoteSha) {
          // 网络暂时离线但本机此前已通过验证：允许先离线查看本机缓存
          showAuthStatus("");
          unlockApp();
          updateSyncUi("error", "离线缓存");
          showToast("当前网络无法连接 GitHub，已加载本机缓存");
        } else {
          showAuthStatus(err.message || "无法连接 GitHub，请检查网络或配置", true);
        }
      } finally {
        els.btnAuthSubmit.disabled = false;
      }
    } else {
      updateSyncUi("local");
      openAuthGate(false);
    }
  }

  // ==================== 工具函数 ====================
  function generateId(prefix) {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function parseTags(str) {
    return String(str || "")
      .split(/[,，、\s]+/)
      .map(s => s.replace(/^#/, "").trim())
      .filter(Boolean)
      .filter((v, i, arr) => arr.indexOf(v) === i);
  }

  function formatDate(iso, withTime = false) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    if (!withTime) return `${y}-${m}-${day}`;
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    return `${y}-${m}-${day} ${hh}:${mm}`;
  }

  function stripMarkdown(md) {
    return String(md || "")
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/`([^`]+)`/g, "$1")
      .replace(/@\[[^\]]*\]\([^)]*\)/g, " [HTML页面] ")
      .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/[#>*_\-~]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function renderLatex(tex, displayMode = false) {
    const clean = String(tex || "").trim();
    if (!clean) return "";
    if (window.katex && typeof window.katex.renderToString === "function") {
      try {
        return window.katex.renderToString(clean, {
          displayMode,
          throwOnError: false,
          strict: false
        });
      } catch {
        // fallback below
      }
    }
    return displayMode
      ? `<pre><code>${escapeHtml(clean)}</code></pre>`
      : `<code>${escapeHtml(clean)}</code>`;
  }

  /**
   * 轻量、安全的 Markdown + LaTeX 渲染器（防 XSS）
   */
  function renderMarkdown(md) {
    if (!md) return "<p class='hint-text'>暂无正文内容</p>";

    const codeBlocks = [];
    const mathBlocks = [];
    let text = String(md).replace(/\r\n/g, "\n");

    text = text.replace(/```([\w-]*)\n([\s\S]*?)```/g, (_, lang, code) => {
      const idx = codeBlocks.length;
      codeBlocks.push(`<pre><code class="lang-${escapeHtml(lang)}">${escapeHtml(code.replace(/\n$/, ""))}</code></pre>`);
      return `\u0000CODEBLOCK_${idx}\u0000`;
    });

    // 提取块级公式 $$...$$ 或 \[...\]
    text = text.replace(/\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]/g, (_, m1, m2) => {
      const idx = mathBlocks.length;
      mathBlocks.push(`<div class="md-math-block">${renderLatex(m1 ?? m2, true)}</div>`);
      return `\n\u0000MATHBLOCK_${idx}\u0000\n`;
    });

    const lines = text.split("\n");
    const html = [];
    const listStack = []; // [{ type: 'ul'|'ol', indent: number }]
    let inQuote = false;

    const closeListsTo = (targetLen = 0) => {
      while (listStack.length > targetLen) {
        const top = listStack.pop();
        html.push(`</${top.type}>`);
      }
    };
    const closeQuote = () => {
      if (inQuote) { html.push("</blockquote>"); inQuote = false; }
    };

    const formatInline = (raw) => {
      const tokens = [];
      const stash = (renderedHtml) => {
        const idx = tokens.length;
        tokens.push(renderedHtml);
        return `\u0001TOK_${idx}\u0001`;
      };

      // 1. 先保护行内代码与行内 LaTeX 公式（防止 * _ 等符号被误解析为斜体）
      let src = String(raw || "");
      src = src.replace(/`([^`]+)`/g, (_, code) => stash(`<code>${escapeHtml(code)}</code>`));
      src = src.replace(/\\\((.+?)\\\)|\$(?!\s)([^$\n]+?)(?<!\s)\$/g, (_, m1, m2) => {
        return stash(renderLatex(m1 ?? m2, false));
      });

      // 2. 转义其余普通文本并解析图片、链接、加粗、斜体、删除线
      let s = escapeHtml(src);
      s = s.replace(/!\[([^\]]*)\]\((gh-img:\/\/images\/[A-Za-z0-9._/-]+)\)/g, (_, alt, uri) => {
        const repoPath = uri.slice("gh-img://".length);
        return `<img data-gh-img="${repoPath}" alt="${alt}" class="md-image md-image-loading" loading="lazy">`;
      });
      s = s.replace(/!\[([^\]]*)\]\(((?:https?:\/\/[^\s)]+)|(?:data:image\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=]+))\)/g,
        '<img src="$2" alt="$1" class="md-image" loading="lazy">'
      );
      s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
      s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
      s = s.replace(/\*([^*]+)\*/g, "<em>$1</em>");
      s = s.replace(/~~([^~]+)~~/g, "<del>$1</del>");

      // 3. 还原行内代码与公式
      return s.replace(/\u0001TOK_(\d+)\u0001/g, (_, i) => tokens[Number(i)] || "");
    };

    const parseTableRow = (line) => {
      let s = line.trim();
      if (s.startsWith("|")) s = s.slice(1);
      if (s.endsWith("|")) s = s.slice(0, -1);
      return s.split("|").map(cell => cell.trim());
    };

    for (let i = 0; i < lines.length; i++) {
      const rawLine = lines[i];
      const trimmed = rawLine.trim();

      const cbMatch = trimmed.match(/^\u0000CODEBLOCK_(\d+)\u0000$/);
      if (cbMatch) {
        closeListsTo(0);
        closeQuote();
        html.push(codeBlocks[Number(cbMatch[1])]);
        continue;
      }

      const mbMatch = trimmed.match(/^\u0000MATHBLOCK_(\d+)\u0000$/);
      if (mbMatch) {
        closeListsTo(0);
        closeQuote();
        html.push(mathBlocks[Number(mbMatch[1])]);
        continue;
      }

      if (!trimmed) {
        closeListsTo(0);
        closeQuote();
        continue;
      }

      // 嵌入 HTML 块：@[文件名.html](gh-html://embeds/... 或 data:text/html;base64,...)
      const htmlEmbedMatch = trimmed.match(/^@\[([^\]]*)\]\((gh-html:\/\/embeds\/[A-Za-z0-9._/-]+|data:text\/html;base64,[A-Za-z0-9+/=]+)\)$/);
      if (htmlEmbedMatch) {
        closeListsTo(0);
        closeQuote();
        const title = escapeHtml(htmlEmbedMatch[1] || "嵌入页面.html");
        const src = escapeHtml(htmlEmbedMatch[2]);
        html.push(`
          <div class="md-html-embed" data-html-src="${src}" data-html-title="${title}">
            <div class="md-html-bar">
              <span class="md-html-name">📄 ${title}</span>
              <div class="md-html-actions">
                <button type="button" class="md-html-btn" data-html-action="fullscreen">全屏查看</button>
                <button type="button" class="md-html-btn" data-html-action="newtab">新窗口 ↗</button>
              </div>
            </div>
            <div class="md-html-status">正在加载嵌入的 HTML 页面...</div>
          </div>
        `);
        continue;
      }

      // Markdown 表格
      if (trimmed.includes("|") && i + 1 < lines.length && /^\|?[\s:-]+\|[\s|:-]+$/.test(lines[i + 1].trim())) {
        closeListsTo(0);
        closeQuote();
        const headers = parseTableRow(trimmed);
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].trim().includes("|")) {
          rows.push(parseTableRow(lines[i]));
          i++;
        }
        i--;
        const thead = `<thead><tr>${headers.map(h => `<th>${formatInline(h)}</th>`).join("")}</tr></thead>`;
        const tbody = `<tbody>${rows.map(r => `<tr>${headers.map((_, idx) => `<td>${formatInline(r[idx] || "")}</td>`).join("")}</tr>`).join("")}</tbody>`;
        html.push(`<div class="md-table-wrap"><table>${thead}${tbody}</table></div>`);
        continue;
      }

      if (/^([-*_]){3,}$/.test(trimmed)) {
        closeListsTo(0);
        closeQuote();
        html.push("<hr>");
        continue;
      }

      const headingMatch = trimmed.match(/^(#{1,4})\s+(.*)$/);
      if (headingMatch) {
        closeListsTo(0);
        closeQuote();
        const level = Math.min(3, headingMatch[1].length);
        html.push(`<h${level}>${formatInline(headingMatch[2])}</h${level}>`);
        continue;
      }

      if (trimmed.startsWith("> ")) {
        closeListsTo(0);
        if (!inQuote) {
          html.push("<blockquote>");
          inQuote = true;
        }
        html.push(`<p>${formatInline(trimmed.slice(2))}</p>`);
        continue;
      } else {
        closeQuote();
      }

      // 支持多级缩进嵌套的有序/无序列表
      const indent = rawLine.replace(/\t/g, "  ").match(/^(\s*)/)[1].length;
      const ulMatch = trimmed.match(/^[-*+•]\s+(.*)$/);
      const olMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
      if (ulMatch || olMatch) {
        const listType = olMatch ? "ol" : "ul";
        const contentText = olMatch ? olMatch[2] : ulMatch[1];

        while (listStack.length > 0 && indent < listStack[listStack.length - 1].indent) {
          const popped = listStack.pop();
          html.push(`</${popped.type}>`);
        }

        const top = listStack[listStack.length - 1];
        if (!top || indent > top.indent) {
          html.push(`<${listType}>`);
          listStack.push({ type: listType, indent });
        } else if (top.type !== listType) {
          html.push(`</${top.type}><${listType}>`);
          listStack[listStack.length - 1] = { type: listType, indent };
        }

        html.push(`<li>${formatInline(contentText)}</li>`);
        continue;
      }

      closeListsTo(0);
      html.push(`<p>${formatInline(trimmed)}</p>`);
    }

    closeListsTo(0);
    closeQuote();
    return html.join("\n");
  }

  function showToast(message) {
    const container = document.getElementById("toast-container");
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(6px)";
      toast.style.transition = "0.2s ease";
      setTimeout(() => toast.remove(), 220);
    }, 2400);
  }

  // ==================== 极北风雪粒子画布 ====================
  const bgSnowControl = {
    start: () => {},
    stop: () => {}
  };

  function initSnowCanvas() {
    const canvas = document.getElementById("snow-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;
    let particles = [];
    let rafId = null;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = reduceMotion ? 24 : Math.min(58, Math.max(28, Math.floor((width * height) / 26000)));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 0.9 + Math.random() * 1.9,
        vy: 0.25 + Math.random() * 0.65,
        vx: -0.18 + Math.random() * 0.42,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.16 + Math.random() * 0.36
      }));
    }

    function drawFrame(t) {
      if (!textSnow.enabled) {
        rafId = null;
        ctx.clearRect(0, 0, width, height);
        return;
      }
      ctx.clearRect(0, 0, width, height);
      const isDark = document.documentElement.getAttribute("data-theme") === "dark";
      const rgb = isDark ? "205, 232, 248" : "76, 118, 146";

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!reduceMotion) {
          p.y += p.vy;
          p.x += p.vx + Math.sin(t * 0.0007 + p.phase) * 0.22;
          if (p.y > height + 6) {
            p.y = -6;
            p.x = Math.random() * width;
          }
          if (p.x > width + 6) p.x = -6;
          if (p.x < -6) p.x = width + 6;
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${rgb}, ${p.alpha})`;
        ctx.fill();
      }

      if (!reduceMotion) {
        rafId = requestAnimationFrame(drawFrame);
      }
    }

    bgSnowControl.start = () => {
      if (rafId) return;
      canvas.classList.remove("hidden");
      resize();
      rafId = requestAnimationFrame(drawFrame);
    };

    bgSnowControl.stop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      ctx.clearRect(0, 0, width, height);
      canvas.classList.add("hidden");
    };

    resize();
    window.addEventListener("resize", resize);
    if (textSnow.enabled) {
      rafId = requestAnimationFrame(drawFrame);
    } else {
      canvas.classList.add("hidden");
    }
  }

  // ==================== DOM 引用 ====================
  const els = {
    // 解锁屏与双界入口
    authGate: document.getElementById("auth-gate"),
    realmGate: document.getElementById("realm-gate"),
    samiHorizon: document.getElementById("sami-horizon"),
    declarationOverlay: document.getElementById("declaration-overlay"),
    declarationInner: document.getElementById("declaration-inner"),
    declarationEmblem: document.getElementById("declaration-emblem"),
    declarationKicker: document.getElementById("declaration-kicker"),
    declarationUpper: document.getElementById("declaration-upper"),
    declarationLower: document.getElementById("declaration-lower"),
    declarationSource: document.getElementById("declaration-source"),
    btnEnterWork: document.getElementById("btn-enter-work"),
    btnEnterLife: document.getElementById("btn-enter-life"),
    realmStatWorkCards: document.getElementById("realm-stat-work-cards"),
    realmStatWorkEssays: document.getElementById("realm-stat-work-essays"),
    realmStatLifeCards: document.getElementById("realm-stat-life-cards"),
    realmStatLifeEssays: document.getElementById("realm-stat-life-essays"),
    hudTotalCards: document.getElementById("hud-total-cards"),
    hudTotalEssays: document.getElementById("hud-total-essays"),
    realmSyncHint: document.getElementById("realm-sync-hint"),
    btnBrandHome: document.getElementById("btn-brand-home"),
    brandRealmSub: document.getElementById("brand-realm-sub"),
    btnRealmWork: document.getElementById("btn-realm-work"),
    btnRealmLife: document.getElementById("btn-realm-life"),
    appShell: document.getElementById("app-shell"),
    authForm: document.getElementById("auth-form"),
    authStatus: document.getElementById("auth-status"),
    ghOwner: document.getElementById("gh-owner"),
    ghRepo: document.getElementById("gh-repo"),
    ghBranch: document.getElementById("gh-branch"),
    ghPath: document.getElementById("gh-path"),
    ghToken: document.getElementById("gh-token"),
    btnAuthSubmit: document.getElementById("btn-auth-submit"),
    btnLocalOnly: document.getElementById("btn-local-only"),
    btnSyncStatus: document.getElementById("btn-sync-status"),
    btnPetToggle: document.getElementById("btn-pet-toggle"),
    btnSnowToggle: document.getElementById("btn-snow-toggle"),
    syncDot: document.getElementById("sync-dot"),
    syncText: document.getElementById("sync-text"),
    syncSummaryBadge: document.getElementById("sync-summary-badge"),
    syncSummaryMeta: document.getElementById("sync-summary-meta"),
    btnPullNow: document.getElementById("btn-pull-now"),
    btnPushNow: document.getElementById("btn-push-now"),
    btnOpenSyncConfig: document.getElementById("btn-open-sync-config"),
    btnLockLogout: document.getElementById("btn-lock-logout"),

    tabKnowledge: document.getElementById("tab-knowledge"),
    tabEssays: document.getElementById("tab-essays"),
    countKnowledge: document.getElementById("count-knowledge"),
    countEssays: document.getElementById("count-essays"),
    viewKnowledge: document.getElementById("view-knowledge"),
    viewEssays: document.getElementById("view-essays"),
    globalSearch: document.getElementById("global-search"),
    btnTheme: document.getElementById("btn-theme"),
    btnDataModal: document.getElementById("btn-data-modal"),

    // 知识区
    btnModeStack: document.getElementById("btn-mode-stack"),
    btnModeGrid: document.getElementById("btn-mode-grid"),
    btnNewCard: document.getElementById("btn-new-card"),
    btnEmptyNewCard: document.getElementById("btn-empty-new-card"),
    categoryPills: document.getElementById("category-pills"),
    filterPinned: document.getElementById("filter-pinned"),
    sortCards: document.getElementById("sort-cards"),
    searchStatusBar: document.getElementById("search-status-bar"),
    searchStatusText: document.getElementById("search-status-text"),
    btnClearSearch: document.getElementById("btn-clear-search"),
    stackBreadcrumb: document.getElementById("stack-breadcrumb"),
    btnBackToStacks: document.getElementById("btn-back-to-stacks"),
    breadcrumbCurrent: document.getElementById("breadcrumb-current"),
    scopeTabs: document.getElementById("scope-tabs"),
    btnNewCardInCat: document.getElementById("btn-new-card-in-cat"),
    stacksGrid: document.getElementById("stacks-grid"),
    cardsGrid: document.getElementById("cards-grid"),
    cardsEmpty: document.getElementById("cards-empty"),

    // 随笔区
    essayTitleInput: document.getElementById("essay-title-input"),
    essayContentInput: document.getElementById("essay-content-input"),
    essayTagsInput: document.getElementById("essay-tags-input"),
    essayImageInput: document.getElementById("essay-image-input"),
    moodSelector: document.getElementById("mood-selector"),
    btnPublishEssay: document.getElementById("btn-publish-essay"),
    essayMoodFilters: document.getElementById("essay-mood-filters"),
    essayStatsText: document.getElementById("essay-stats-text"),
    essaysTimeline: document.getElementById("essays-timeline"),
    essaysEmpty: document.getElementById("essays-empty"),

    // 卡片弹窗
    cardModal: document.getElementById("card-modal"),
    cardModalPanel: document.getElementById("card-modal-panel"),
    cardModalModeBadge: document.getElementById("card-modal-mode-badge"),
    cardModalTitle: document.getElementById("card-modal-title"),
    btnSnowClear: document.getElementById("btn-snow-clear"),
    btnTogglePaper: document.getElementById("btn-toggle-paper"),
    paperStyleBar: document.getElementById("paper-style-bar"),
    btnToggleCardSearch: document.getElementById("btn-toggle-card-search"),
    btnToggleDraw: document.getElementById("btn-toggle-draw"),
    btnToggleCardEdit: document.getElementById("btn-toggle-card-edit"),
    btnCardPin: document.getElementById("btn-card-pin"),
    btnCardDelete: document.getElementById("btn-card-delete"),
    btnCloseCardModal: document.getElementById("btn-close-card-modal"),
    cardSearchBar: document.getElementById("card-search-bar"),
    cardSearchInput: document.getElementById("card-search-input"),
    cardSearchCount: document.getElementById("card-search-count"),
    btnCardSearchPrev: document.getElementById("btn-card-search-prev"),
    btnCardSearchNext: document.getElementById("btn-card-search-next"),
    btnCloseCardSearch: document.getElementById("btn-close-card-search"),
    drawToolbar: document.getElementById("draw-toolbar"),
    drawToolGroup: document.getElementById("draw-tool-group"),
    drawColorGroup: document.getElementById("draw-color-group"),
    drawSizeGroup: document.getElementById("draw-size-group"),
    btnDrawUndo: document.getElementById("btn-draw-undo"),
    btnDrawClear: document.getElementById("btn-draw-clear"),
    btnDrawDone: document.getElementById("btn-draw-done"),
    cardReadView: document.getElementById("card-read-view"),
    cardReadStage: document.getElementById("card-read-stage"),
    textSnowCanvas: document.getElementById("text-snow-canvas"),
    cardDrawLayer: document.getElementById("card-draw-layer"),
    cardReadMeta: document.getElementById("card-read-meta"),
    cardReadTitle: document.getElementById("card-read-title"),
    cardReadSummary: document.getElementById("card-read-summary"),
    cardReadContent: document.getElementById("card-read-content"),
    inlineAppendBox: document.getElementById("inline-append-box"),
    inlineAppendInput: document.getElementById("inline-append-input"),
    inlineImageInput: document.getElementById("inline-image-input"),
    inlineHtmlInput: document.getElementById("inline-html-input"),
    btnInlineAppendCommit: document.getElementById("btn-inline-append-commit"),
    cardEditForm: document.getElementById("card-edit-form"),
    cardInputTitle: document.getElementById("card-input-title"),
    cardInputDomain: document.getElementById("card-input-domain"),
    cardInputCategory: document.getElementById("card-input-category"),
    cardInputScope: document.getElementById("card-input-scope"),
    cardInputSummary: document.getElementById("card-input-summary"),
    cardInputTags: document.getElementById("card-input-tags"),
    cardInputContent: document.getElementById("card-input-content"),
    cardImageInput: document.getElementById("card-image-input"),
    cardHtmlInput: document.getElementById("card-html-input"),
    btnCancelCardEdit: document.getElementById("btn-cancel-card-edit"),

    // 图片放大预览与 HTML 全屏预览
    imageLightbox: document.getElementById("image-lightbox"),
    lightboxImg: document.getElementById("lightbox-img"),
    htmlPreviewModal: document.getElementById("html-preview-modal"),
    htmlPreviewTitle: document.getElementById("html-preview-title"),
    htmlPreviewFrame: document.getElementById("html-preview-frame"),
    btnHtmlPreviewNewtab: document.getElementById("btn-html-preview-newtab"),
    btnCloseHtmlPreview: document.getElementById("btn-close-html-preview"),

    // 提丰小桌宠
    petContainer: document.getElementById("pet-container"),
    petCanvas: document.getElementById("pet-canvas"),
    petBubble: document.getElementById("pet-bubble"),
    btnPetGear: document.getElementById("btn-pet-gear"),
    petPopover: document.getElementById("pet-popover"),
    petEnabledChk: document.getElementById("pet-enabled-chk"),
    petModeOptions: document.getElementById("pet-mode-options"),
    petSkinOptions: document.getElementById("pet-skin-options"),
    petSizeRange: document.getElementById("pet-size-range"),
    petSizeVal: document.getElementById("pet-size-val"),

    // 划词批注
    selectionAnnotBtn: document.getElementById("selection-annot-btn"),
    annotationEditor: document.getElementById("annotation-editor"),
    annotationEditorQuote: document.getElementById("annotation-editor-quote"),
    annotationEditorInput: document.getElementById("annotation-editor-input"),
    btnCancelAnnotation: document.getElementById("btn-cancel-annotation"),
    btnSaveAnnotation: document.getElementById("btn-save-annotation"),
    annotationTooltip: document.getElementById("annotation-tooltip"),
    annotationTooltipBody: document.getElementById("annotation-tooltip-body"),
    annotationTooltipTime: document.getElementById("annotation-tooltip-time"),
    btnEditAnnotation: document.getElementById("btn-edit-annotation"),
    btnDeleteAnnotation: document.getElementById("btn-delete-annotation"),

    // 随笔编辑弹窗
    essayModal: document.getElementById("essay-modal"),
    btnCloseEssayModal: document.getElementById("btn-close-essay-modal"),
    btnCancelEssayEdit: document.getElementById("btn-cancel-essay-edit"),
    essayEditForm: document.getElementById("essay-edit-form"),
    editEssayTitle: document.getElementById("edit-essay-title"),
    editEssayDomain: document.getElementById("edit-essay-domain"),
    editEssayMood: document.getElementById("edit-essay-mood"),
    editEssayTags: document.getElementById("edit-essay-tags"),
    editEssayContent: document.getElementById("edit-essay-content"),

    // 数据弹窗
    dataModal: document.getElementById("data-modal"),
    btnCloseDataModal: document.getElementById("btn-close-data-modal"),
    btnExportJson: document.getElementById("btn-export-json"),
    btnExportMd: document.getElementById("btn-export-md"),
    inputImportJson: document.getElementById("input-import-json"),
    btnResetDemo: document.getElementById("btn-reset-demo")
  };

  // ==================== 主题切换（默认雪昼浅色） ====================
  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "dark") {
      document.documentElement.setAttribute("data-theme", "dark");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
  }

  function toggleTheme() {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    if (isDark) {
      document.documentElement.removeAttribute("data-theme");
      localStorage.setItem(THEME_KEY, "light");
      showToast("已切换至雪昼模式");
    } else {
      document.documentElement.setAttribute("data-theme", "dark");
      localStorage.setItem(THEME_KEY, "dark");
      showToast("已切换至极夜模式");
    }
  }

  // ==================== 视图渲染 ====================
  function getDomainCards(domain = state.domain) {
    return state.data.cards.filter(c => inferCardDomain(c) === domain);
  }

  function getDomainEssays(domain = state.domain) {
    return state.data.essays.filter(e => inferEssayDomain(e) === domain);
  }

  function updateCounts() {
    const workCards = getDomainCards("work").length;
    const workEssays = getDomainEssays("work").length;
    const lifeCards = getDomainCards("life").length;
    const lifeEssays = getDomainEssays("life").length;

    els.countKnowledge.textContent = state.domain === "life" ? lifeCards : workCards;
    els.countEssays.textContent = state.domain === "life" ? lifeEssays : workEssays;

    if (els.realmStatWorkCards) els.realmStatWorkCards.textContent = `${workCards} 枚密文`;
    if (els.realmStatWorkEssays) els.realmStatWorkEssays.textContent = `${workEssays} 条随笔`;
    if (els.realmStatLifeCards) els.realmStatLifeCards.textContent = `${lifeCards} 枚密文`;
    if (els.realmStatLifeEssays) els.realmStatLifeEssays.textContent = `${lifeEssays} 条随笔`;
    if (els.hudTotalCards) els.hudTotalCards.textContent = String(state.data.cards.length);
    if (els.hudTotalEssays) els.hudTotalEssays.textContent = String(state.data.essays.length);
  }

  function switchView(view) {
    state.view = view;
    els.tabKnowledge.classList.toggle("active", view === "knowledge");
    els.tabEssays.classList.toggle("active", view === "essays");
    els.viewKnowledge.classList.toggle("active", view === "knowledge");
    els.viewEssays.classList.toggle("active", view === "essays");
  }

  function syncViewModeButtons() {
    els.btnModeStack.classList.toggle("active", state.viewMode === "stack");
    els.btnModeGrid.classList.toggle("active", state.viewMode === "grid");
  }

  function setViewMode(mode) {
    state.viewMode = mode;
    localStorage.setItem(VIEW_MODE_KEY, mode);
    if (mode === "stack" && state.selectedCategory === "全部") {
      state.expandedCategory = null;
    }
    syncViewModeButtons();
    renderKnowledge();
  }

  function renderCategories() {
    const domainCards = getDomainCards();
    const counts = {};
    domainCards.forEach(c => {
      const cat = c.category || "未分类";
      counts[cat] = (counts[cat] || 0) + 1;
    });
    const categories = ["全部", ...Object.keys(counts)];
    if (!categories.includes(state.selectedCategory)) {
      state.selectedCategory = "全部";
    }
    if (state.expandedCategory && !counts[state.expandedCategory]) {
      state.expandedCategory = null;
    }

    els.categoryPills.innerHTML = categories.map(cat => {
      const count = cat === "全部" ? domainCards.length : counts[cat];
      const active = state.selectedCategory === cat ? "active" : "";
      if (cat === "全部") {
        return `<button class="pill ${active}" data-category="全部">全部 <span class="pill-count">${count}</span></button>`;
      }
      const group = getCategoryGroup(cat);
      return `<button class="pill ${active}" data-category="${escapeHtml(cat)}" data-group="${group.key}"><span class="pill-dot"></span>${escapeHtml(cat)} <span class="pill-count">${count}</span></button>`;
    }).join("");
  }

  function sortCardList(list) {
    return [...list].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      if (state.sortBy === "title") {
        return (a.title || "").localeCompare(b.title || "", "zh-CN");
      }
      const key = state.sortBy === "created" ? "createdAt" : "updatedAt";
      return new Date(b[key] || 0) - new Date(a[key] || 0);
    });
  }

  function getFilteredCards(overrideCategory = null) {
    const q = state.search.trim().toLowerCase();
    const targetCategory = overrideCategory ?? state.selectedCategory;

    const filtered = getDomainCards().filter(card => {
      const cat = card.category || "未分类";
      if (targetCategory !== "全部" && cat !== targetCategory) return false;
      if (state.onlyPinned && !card.pinned) return false;
      if (!q) return true;
      const annText = (card.annotations || []).map(a => `${a.quote || ""} ${a.note || ""}`).join(" ");
      const haystack = [
        card.title,
        cat,
        card.summary,
        card.content,
        annText,
        ...(card.tags || [])
      ].join(" ").toLowerCase();
      return haystack.includes(q);
    });

    return sortCardList(filtered);
  }

  function renderStackDeckView(cards) {
    // 按分类聚合为密文堆叠
    const groupsMap = new Map();
    cards.forEach(card => {
      const cat = card.category || "未分类";
      if (!groupsMap.has(cat)) groupsMap.set(cat, []);
      groupsMap.get(cat).push(card);
    });

    const stacks = Array.from(groupsMap.entries()).map(([category, items]) => {
      const sorted = sortCardList(items);
      const latestTime = Math.max(...sorted.map(c => new Date(c.updatedAt || c.createdAt || 0).getTime()));
      return { category, items: sorted, latestTime, group: getCategoryGroup(category) };
    });

    // 堆叠本身按排序选项排列
    stacks.sort((a, b) => {
      if (state.sortBy === "title") {
        return a.category.localeCompare(b.category, "zh-CN");
      }
      return b.latestTime - a.latestTime;
    });

    els.stacksGrid.innerHTML = stacks.map((stack, idx) => {
      const { category, items, group } = stack;
      const lead = items[0];
      const leadSummary = lead.summary || stripMarkdown(lead.content).slice(0, 96) || "点击展开查看该分类下的全部密文卡片。";
      const previewHtml = items.slice(0, 3).map(item => `
        <li class="stack-preview-item">
          <span class="stack-preview-dot">${item.pinned ? "✦" : "◈"}</span>
          <span class="stack-preview-text">${escapeHtml(item.title)}</span>
        </li>
      `).join("");

      const stars = items.length >= 3 ? "✶" : (items.length === 2 ? "✦✦" : "✦");
      const generalCount = items.filter(c => inferCardScope(c) === "general").length;
      const projectCount = items.length - generalCount;
      const layer2 = items.length >= 3 ? `<div class="stack-layer stack-layer-2" aria-hidden="true"></div>` : "";
      const layer1 = items.length >= 2 ? `<div class="stack-layer stack-layer-1" aria-hidden="true"></div>` : "";

      return `
        <article class="stack-deck" style="animation-delay:${Math.min(idx * 55, 330)}ms" data-stack-category="${escapeHtml(category)}" data-group="${group.key}" tabindex="0" role="button" aria-label="展开 ${escapeHtml(category)} 堆叠，共 ${items.length} 枚密文">
          ${layer2}
          ${layer1}
          <div class="stack-front">
            <img src="${group.img}" alt="" class="foldartal-watermark-img" aria-hidden="true">
            <div class="stack-head">
              <span class="group-badge"><span>${group.rune}</span><span>${group.label}</span></span>
              <span class="stack-count-badge"><span class="stack-stars">${stars}</span>${items.length} 枚密文</span>
            </div>
            <h3 class="stack-cat-title">${escapeHtml(category)}</h3>
            <p class="stack-lead-summary">${escapeHtml(leadSummary)}</p>
            <ul class="stack-preview-list">${previewHtml}</ul>
            <div class="stack-foot">
              <span class="stack-scope-meta">通用 ${generalCount} · 工程 ${projectCount}</span>
              <span class="stack-open-hint">展开堆叠 →</span>
            </div>
          </div>
        </article>
      `;
    }).join("");
  }

  function highlightSearchText(raw, query) {
    const str = String(raw || "");
    const q = String(query || "").trim();
    if (!q) return escapeHtml(str);
    const lowerStr = str.toLowerCase();
    const lowerQ = q.toLowerCase();
    let out = "";
    let pos = 0;
    while (pos < str.length) {
      const idx = lowerStr.indexOf(lowerQ, pos);
      if (idx === -1) {
        out += escapeHtml(str.slice(pos));
        break;
      }
      out += escapeHtml(str.slice(pos, idx));
      out += `<mark class="search-hit">${escapeHtml(str.slice(idx, idx + q.length))}</mark>`;
      pos = idx + q.length;
    }
    return out;
  }

  function renderSingleCardHtml(card) {
    const cat = card.category || "未分类";
    const group = getCategoryGroup(cat);
    const scope = inferCardScope(card);
    const scopeLabel = scope === "project" ? "⚙ 工程知识" : "✦ 通用知识";
    const summary = card.summary || stripMarkdown(card.content).slice(0, 110) || "暂无摘要";
    const tagsHtml = (card.tags || []).slice(0, 3).map(t => `<span class="tag">#${escapeHtml(t)}</span>`).join("");
    const pinHtml = card.pinned ? `<span class="card-pin-badge">✦ 置顶</span>` : "";
    const q = state.search.trim();

    return `
      <article class="knowledge-card ${card.pinned ? "pinned" : ""}" data-card-id="${escapeHtml(card.id)}" data-group="${group.key}" tabindex="0">
        <span class="card-watermark" aria-hidden="true">${group.rune}</span>
        <div class="card-top">
          <span class="card-category"><span>${group.rune}</span><span>${escapeHtml(cat)}</span></span>
          <div class="card-top-right">
            <span class="card-scope-badge scope-${scope}">${scopeLabel}</span>
            ${pinHtml}
          </div>
        </div>
        <h3 class="card-title">${highlightSearchText(card.title, q)}</h3>
        <p class="card-summary">${highlightSearchText(summary, q)}</p>
        <div class="card-footer">
          <div class="card-tags">${tagsHtml}</div>
          <span class="card-date">${formatDate(card.updatedAt || card.createdAt)}</span>
        </div>
      </article>
    `;
  }

  function renderFlatCards(cards, groupedByScope = false) {
    if (!groupedByScope) {
      els.cardsGrid.innerHTML = cards.map(renderSingleCardHtml).join("");
      return;
    }

    const generalCards = cards.filter(c => inferCardScope(c) === "general");
    const projectCards = cards.filter(c => inferCardScope(c) === "project");

    const buildSection = (scopeKey, icon, title, subtitle, list) => `
      <div class="scope-section-header">
        <div class="scope-section-title">
          <span>${icon} ${title}</span>
          <span class="scope-section-sub">${subtitle}</span>
          <span class="scope-section-badge">${list.length} 枚</span>
        </div>
        <button type="button" class="btn-ghost btn-sm" data-quick-add-scope="${scopeKey}">+ 新增${title}</button>
      </div>
      ${list.length
        ? list.map(renderSingleCardHtml).join("")
        : `<div class="scope-empty-hint" style="grid-column: 1 / -1; padding: 14px 6px; font-size: 13px; color: var(--text-muted);">此分组暂无密文板，可点击右侧「+ 新增${title}」刻录。</div>`
      }
    `;

    els.cardsGrid.innerHTML =
      buildSection("general", "✦", "通用知识", "总结经验 · 可跨项目复用", generalCards) +
      buildSection("project", "⚙", "工程知识", "只针对当前工程", projectCards);
  }

  function renderKnowledge() {
    syncViewModeButtons();
    renderCategories();

    const isSearching = state.search.trim().length > 0;
    const isStackOverview =
      state.viewMode === "stack" &&
      !state.expandedCategory &&
      state.selectedCategory === "全部" &&
      !isSearching &&
      !state.onlyPinned;

    const activeCategory = state.expandedCategory || state.selectedCategory;
    const allCatCards = getFilteredCards(activeCategory);

    if (els.searchStatusBar) {
      if (isSearching) {
        els.searchStatusText.textContent = `检索关键字「${state.search.trim()}」· 在当前界域命中 ${allCatCards.length} 枚密文`;
        els.searchStatusBar.classList.remove("hidden");
      } else {
        els.searchStatusBar.classList.add("hidden");
      }
    }

    // 引导栏：仅在堆叠模式下展开了特定分类时展示
    const showBreadcrumb = state.viewMode === "stack" && activeCategory !== "全部";
    let displayCards = allCatCards;

    if (showBreadcrumb) {
      const group = getCategoryGroup(activeCategory);
      const generalCount = allCatCards.filter(c => inferCardScope(c) === "general").length;
      const projectCount = allCatCards.length - generalCount;

      els.stackBreadcrumb.setAttribute("data-group", group.key);
      els.breadcrumbCurrent.innerHTML = `
        <span class="breadcrumb-rune">${group.rune}</span>
        <span class="breadcrumb-title">${escapeHtml(activeCategory)}</span>
        <span class="breadcrumb-sub">${group.label} · 共 ${allCatCards.length} 枚密文</span>
      `;
      if (els.scopeTabs) {
        els.scopeTabs.querySelectorAll("button[data-scope]").forEach(btn => {
          const sc = btn.dataset.scope;
          btn.classList.toggle("active", state.selectedScope === sc);
          if (sc === "all") btn.textContent = `全部 (${allCatCards.length})`;
          else if (sc === "general") btn.textContent = `✦ 通用知识 (${generalCount})`;
          else if (sc === "project") btn.textContent = `⚙ 工程知识 (${projectCount})`;
        });
      }
      els.stackBreadcrumb.classList.remove("hidden");

      if (state.selectedScope !== "all") {
        displayCards = allCatCards.filter(c => inferCardScope(c) === state.selectedScope);
      }
    } else {
      els.stackBreadcrumb.classList.add("hidden");
    }

    if (displayCards.length === 0 && !(showBreadcrumb && state.selectedScope === "all" && allCatCards.length > 0)) {
      els.stacksGrid.classList.add("hidden");
      els.cardsGrid.classList.add("hidden");
      els.stacksGrid.innerHTML = "";
      els.cardsGrid.innerHTML = "";
      els.cardsEmpty.classList.remove("hidden");
      return;
    }

    els.cardsEmpty.classList.add("hidden");

    if (isStackOverview) {
      els.cardsGrid.classList.add("hidden");
      els.stacksGrid.classList.remove("hidden");
      renderStackDeckView(allCatCards);
    } else {
      els.stacksGrid.classList.add("hidden");
      els.cardsGrid.classList.remove("hidden");
      const shouldGroupByScope = showBreadcrumb && state.selectedScope === "all";
      renderFlatCards(displayCards, shouldGroupByScope);
    }
  }

  // ==================== 冰原随笔渲染 ====================
  function getFilteredEssays() {
    const q = state.search.trim().toLowerCase();
    return getDomainEssays()
      .filter(essay => {
        if (state.selectedMood !== "全部" && essay.mood !== state.selectedMood) return false;
        if (!q) return true;
        const haystack = [
          essay.title,
          essay.content,
          essay.mood,
          ...(essay.tags || [])
        ].join(" ").toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  }

  function renderEssays() {
    const essays = getFilteredEssays();
    els.essayStatsText.textContent = `共观测 ${essays.length} 条手记`;

    if (essays.length === 0) {
      els.essaysTimeline.innerHTML = "";
      els.essaysEmpty.classList.remove("hidden");
      return;
    }

    els.essaysEmpty.classList.add("hidden");
    els.essaysTimeline.innerHTML = essays.map(essay => {
      const rune = MOOD_RUNE[essay.mood] || "ᚲ";
      const titleHtml = essay.title ? `<h3 class="essay-title">${escapeHtml(essay.title)}</h3>` : "";
      const tagsHtml = (essay.tags && essay.tags.length)
        ? `<div class="essay-tags">${essay.tags.map(t => `<span class="tag">#${escapeHtml(t)}</span>`).join("")}</div>`
        : "";
      return `
        <article class="essay-item" data-essay-id="${escapeHtml(essay.id)}">
          <div class="essay-header">
            <div class="essay-meta-left">
              <span class="essay-mood-badge">${rune} ${escapeHtml(essay.mood || "手记")}</span>
              <time class="essay-time">${formatDate(essay.createdAt, true)}</time>
            </div>
            <div class="essay-actions">
              <button class="essay-action-btn promote" data-action="promote" title="整理并刻录为知识密文板">✦ 刻录为密文</button>
              <button class="essay-action-btn" data-action="edit">修订</button>
              <button class="essay-action-btn delete" data-action="delete">移除</button>
            </div>
          </div>
          ${titleHtml}
          <div class="essay-body markdown-body">${renderMarkdown(essay.content)}</div>
          ${tagsHtml}
        </article>
      `;
    }).join("");
    hydrateGitHubImages(els.essaysTimeline);
    hydrateGitHubEmbeds(els.essaysTimeline);
  }

  function renderAll() {
    updateCounts();
    renderKnowledge();
    renderEssays();
  }

  // ==================== 知识密文弹窗逻辑（就地读写一体化 + 可选源码视图） ====================
  function splitMarkdownBlocks(md) {
    const text = String(md || "").replace(/\r\n/g, "\n").trim();
    if (!text) return [];
    const lines = text.split("\n");
    const blocks = [];
    let buf = [];
    let inFence = false;
    let inMath = false;

    const flush = () => {
      if (buf.length) {
        blocks.push(buf.join("\n"));
        buf = [];
      }
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();

      if (trimmed.startsWith("```")) {
        buf.push(line);
        inFence = !inFence;
        if (!inFence) flush();
        continue;
      }
      if (inFence) {
        buf.push(line);
        continue;
      }

      if (trimmed === "$$" || (trimmed.startsWith("$$") && !trimmed.endsWith("$$"))) {
        buf.push(line);
        inMath = !inMath;
        if (!inMath) flush();
        continue;
      }
      if (inMath) {
        buf.push(line);
        continue;
      }

      if (!trimmed) {
        flush();
        continue;
      }
      buf.push(line);
    }
    flush();
    return blocks;
  }

  function renderMarkdownBlocks(md) {
    const blocks = splitMarkdownBlocks(md);
    if (!blocks.length) return "";
    return blocks.map((block, idx) =>
      `<div class="md-block" data-block-idx="${idx}" title="点击可直接修改此段">${renderMarkdown(block)}</div>`
    ).join("\n");
  }

  function getActiveCard() {
    if (state.activeCardId) {
      return state.data.cards.find(c => c.id === state.activeCardId) || null;
    }
    return state.draftCard || null;
  }

  function ensureCardMaterialized() {
    if (state.activeCardId) return getActiveCard();
    if (!state.draftCard) return null;
    const card = state.draftCard;
    state.data.cards.unshift(card);
    state.activeCardId = card.id;
    state.draftCard = null;
    if (state.domain !== card.domain) {
      state.domain = card.domain;
      state.selectedCategory = "全部";
      state.expandedCategory = null;
      syncDomainUi();
    }
    return card;
  }

  function renderCardInlineMeta(card) {
    const dom = inferCardDomain(card);
    const scope = inferCardScope(card);
    const cat = card.category || "未分类";
    const tagsStr = (card.tags || []).join(", ");

    els.cardReadMeta.innerHTML = `
      <select class="meta-inline-select" id="inline-meta-domain" title="切换工作学习 / 生活">
        <option value="work" ${dom === "work" ? "selected" : ""}>ᛟ 工作学习</option>
        <option value="life" ${dom === "life" ? "selected" : ""}>ᛒ 生活</option>
      </select>
      <select class="meta-inline-select" id="inline-meta-scope" title="切换通用知识 / 工程知识">
        <option value="general" ${scope === "general" ? "selected" : ""}>✦ 通用知识</option>
        <option value="project" ${scope === "project" ? "selected" : ""}>⚙ 工程知识</option>
      </select>
      <input type="text" class="meta-inline-input" id="inline-meta-category" list="category-suggestions" value="${escapeHtml(cat)}" placeholder="分类" title="点击修改堆叠分类">
      <input type="text" class="meta-inline-input tags-input" id="inline-meta-tags" value="${escapeHtml(tagsStr)}" placeholder="#标签，逗号分隔" title="点击修改标签">
      <span>· 最近刻录 ${formatDate(card.updatedAt || card.createdAt, true)}</span>
    `;
  }

  function autoResizeTextarea(ta) {
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${Math.max(44, ta.scrollHeight)}px`;
  }

  function openCardModal(cardId, editMode = false, prefill = null) {
    state.activeCardId = cardId;
    state.isEditingCard = editMode;
    state.promotingEssayId = prefill?.fromEssayId || null;

    let card = cardId ? state.data.cards.find(c => c.id === cardId) : null;
    if (!card) {
      const now = new Date().toISOString();
      const defaultCat = state.domain === "life" ? "生活日常" : "项目复盘";
      const defaultScope = state.selectedScope === "project" ? "project" : "general";
      state.draftCard = {
        id: generateId("card"),
        domain: prefill?.domain || state.domain,
        title: prefill?.title || "",
        category: prefill?.category || defaultCat,
        scope: prefill?.scope || defaultScope,
        summary: prefill?.summary || "",
        tags: parseTags(prefill?.tags || ""),
        content: prefill?.content || "",
        pinned: false,
        createdAt: now,
        updatedAt: now
      };
      // 从随笔一键沉淀时，直接落版创建以便立即可用
      if (prefill?.fromEssayId) {
        ensureCardMaterialized();
        saveData();
        renderAll();
      }
      card = getActiveCard();
    } else {
      state.draftCard = null;
    }

    const group = getCategoryGroup(card.category || "项目复盘");
    if (els.cardModalPanel) {
      els.cardModalPanel.setAttribute("data-group", group.key);
    }

    if (editMode) {
      setDrawMode(false);
      stopTextSnow();
      closeCardSearch(false);
      els.paperStyleBar?.classList.add("hidden");
      els.btnTogglePaper?.classList.remove("active-draw");
      els.cardReadView.classList.add("hidden");
      els.cardEditForm.classList.remove("hidden");
      els.btnSnowClear?.classList.add("hidden");
      els.btnTogglePaper?.classList.add("hidden");
      els.btnToggleCardSearch.classList.add("hidden");
      els.btnToggleDraw.classList.add("hidden");
      els.btnToggleCardEdit.classList.remove("hidden");
      els.btnToggleCardEdit.textContent = "排版";
      els.btnCardPin.classList.toggle("hidden", !state.activeCardId);
      els.btnCardDelete.classList.toggle("hidden", !state.activeCardId);

      els.cardModalModeBadge.textContent = "全文源码";
      els.cardModalTitle.textContent = "Markdown 源码";

      els.cardInputTitle.value = card.title || "";
      els.cardInputDomain.value = inferCardDomain(card);
      els.cardInputCategory.value = card.category || "项目复盘";
      els.cardInputScope.value = inferCardScope(card);
      els.cardInputSummary.value = card.summary || "";
      els.cardInputTags.value = (card.tags || []).join(", ");
      els.cardInputContent.value = card.content || "";

      if (state.activeCardId) {
        els.btnCardPin.classList.toggle("active-pin", !!card.pinned);
      }
      setTimeout(() => els.cardInputContent.focus(), 50);
    } else {
      setDrawMode(false);
      els.cardEditForm.classList.add("hidden");
      els.cardReadView.classList.remove("hidden");
      els.btnSnowClear?.classList.toggle("hidden", !textSnow.enabled);
      els.btnTogglePaper?.classList.remove("hidden");
      els.btnToggleCardSearch.classList.remove("hidden");
      els.btnToggleDraw.classList.remove("hidden");
      els.btnToggleCardEdit.classList.remove("hidden");
      els.btnToggleCardEdit.textContent = "源码";
      els.btnCardPin.classList.toggle("hidden", !state.activeCardId);
      els.btnCardDelete.classList.toggle("hidden", !state.activeCardId);
      els.btnCardPin.classList.toggle("active-pin", !!card.pinned);

      els.cardModalModeBadge.textContent = `${group.rune} ${card.category || "知识密文"}`;
      els.cardModalTitle.textContent = state.activeCardId ? "密文板" : "新建密文板";

      renderCardInlineMeta(card);
      els.cardReadTitle.textContent = card.title || "";
      els.cardReadSummary.textContent = card.summary || "";
      els.cardReadSummary.classList.remove("hidden");
      els.cardReadContent.innerHTML = renderMarkdownBlocks(card.content);
      applyCardAnnotations(els.cardReadContent, card.annotations || []);
      hydrateGitHubImages(els.cardReadContent);
      hydrateGitHubEmbeds(els.cardReadContent);
      renderCardDrawings(card);

      if (els.inlineAppendInput) {
        els.inlineAppendInput.value = "";
        autoResizeTextarea(els.inlineAppendInput);
        els.btnInlineAppendCommit?.classList.add("hidden");
      }

      if (cardSearchState.open && cardSearchState.query) {
        applyInCardSearchHighlights(false);
      } else if (state.search.trim()) {
        cardSearchState.open = true;
        cardSearchState.query = state.search.trim();
        els.cardSearchInput.value = cardSearchState.query;
        els.cardSearchBar.classList.remove("hidden");
        applyInCardSearchHighlights(false);
      } else {
        closeCardSearch(false);
      }

      if (!state.activeCardId && !card.title) {
        setTimeout(() => els.cardReadTitle.focus(), 60);
      }
    }

    restoreCardModalSize();
    hideAllAnnotationOverlays();
    els.cardModal.classList.remove("hidden");
    if (!editMode) {
      requestAnimationFrame(() => startTextSnow());
    }
    notifyPetEvent("modalChange");
  }

  function closeCardModal() {
    // 若文末续写框还有未提交的文字，关闭前自动落版保存
    if (els.inlineAppendInput && els.inlineAppendInput.value.trim()) {
      commitInlineAppend(true);
    }
    setDrawMode(false);
    stopTextSnow();
    closeCardSearch(false);
    els.paperStyleBar?.classList.add("hidden");
    els.btnTogglePaper?.classList.remove("active-draw");
    hideAllAnnotationOverlays();
    els.cardModal.classList.add("hidden");
    state.activeCardId = null;
    state.draftCard = null;
    state.isEditingCard = false;
    state.promotingEssayId = null;
    notifyPetEvent("modalChange");
  }

  function commitInlineAppend(silent = false) {
    const val = (els.inlineAppendInput?.value || "").trim();
    if (!val) return;
    const card = ensureCardMaterialized();
    if (!card) return;
    if (!card.title) {
      card.title = stripMarkdown(val).slice(0, 26) || "未命名密文板";
      els.cardReadTitle.textContent = card.title;
    }
    card.content = card.content ? `${card.content.replace(/\s+$/, "")}\n\n${val}` : val;
    card.updatedAt = new Date().toISOString();
    els.inlineAppendInput.value = "";
    autoResizeTextarea(els.inlineAppendInput);
    els.btnInlineAppendCommit?.classList.add("hidden");
    saveData();
    renderAll();
    els.btnCardPin.classList.remove("hidden");
    els.btnCardDelete.classList.remove("hidden");
    refreshActiveCardAnnotationsView();
    if (!silent) {
      showToast("已落版保存");
      notifyPetEvent("save");
    }
  }

  // ==================== 密文板内部关键字查找与高亮 ====================
  const cardSearchState = {
    open: false,
    query: "",
    hits: [],
    index: -1
  };

  function openCardSearch(prefill = null) {
    if (state.isEditingCard || !state.activeCardId) return;
    cardSearchState.open = true;
    if (prefill !== null) {
      cardSearchState.query = prefill;
      els.cardSearchInput.value = prefill;
    }
    els.cardSearchBar.classList.remove("hidden");
    applyInCardSearchHighlights(false);
    setTimeout(() => {
      els.cardSearchInput.focus();
      els.cardSearchInput.select();
    }, 10);
  }

  function closeCardSearch(rerender = true) {
    const wasActive = cardSearchState.open || cardSearchState.query;
    cardSearchState.open = false;
    cardSearchState.query = "";
    cardSearchState.hits = [];
    cardSearchState.index = -1;
    if (els.cardSearchBar) els.cardSearchBar.classList.add("hidden");
    if (els.cardSearchInput) els.cardSearchInput.value = "";
    if (els.cardSearchCount) els.cardSearchCount.textContent = "0 / 0";
    if (rerender && wasActive) {
      refreshActiveCardAnnotationsView();
    }
  }

  function applyInCardSearchHighlights(scrollToFirst = true) {
    refreshActiveCardAnnotationsView();
    const q = (cardSearchState.query || "").trim();
    cardSearchState.hits = [];
    cardSearchState.index = -1;

    if (!q) {
      els.cardSearchCount.textContent = "0 / 0";
      return;
    }

    const targets = [els.cardReadTitle, els.cardReadSummary, els.cardReadContent].filter(el => el && !el.classList.contains("hidden"));
    const lowerQ = q.toLowerCase();

    targets.forEach(container => {
      const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          if (!node.nodeValue) return NodeFilter.FILTER_REJECT;
          if (node.parentElement?.closest(".md-html-embed, .katex, script, style, mark.search-hit")) {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        }
      });

      const textNodes = [];
      let n;
      while ((n = walker.nextNode())) textNodes.push(n);

      textNodes.forEach(node => {
        const text = node.nodeValue;
        const lower = text.toLowerCase();
        const matchIndices = [];
        let pos = 0;
        while (pos <= lower.length - lowerQ.length) {
          const idx = lower.indexOf(lowerQ, pos);
          if (idx === -1) break;
          matchIndices.push(idx);
          pos = idx + lowerQ.length;
        }
        if (!matchIndices.length) return;

        // 从后往前拆分并包裹高亮，保持偏移正确
        for (let i = matchIndices.length - 1; i >= 0; i--) {
          const idx = matchIndices[i];
          const hitNode = idx > 0 ? node.splitText(idx) : node;
          if (lowerQ.length < hitNode.nodeValue.length) {
            hitNode.splitText(lowerQ.length);
          }
          const mark = document.createElement("mark");
          mark.className = "search-hit";
          hitNode.parentNode.insertBefore(mark, hitNode);
          mark.appendChild(hitNode);
        }
      });
    });

    cardSearchState.hits = Array.from(els.cardReadStage.querySelectorAll("mark.search-hit"));
    if (cardSearchState.hits.length > 0) {
      cardSearchState.index = 0;
      updateActiveCardSearchHit(scrollToFirst);
    } else {
      els.cardSearchCount.textContent = "0 / 0";
    }
  }

  function updateActiveCardSearchHit(shouldScroll = true) {
    const total = cardSearchState.hits.length;
    if (!total) {
      els.cardSearchCount.textContent = "0 / 0";
      return;
    }
    cardSearchState.hits.forEach((el, idx) => {
      el.classList.toggle("active-hit", idx === cardSearchState.index);
    });
    els.cardSearchCount.textContent = `${cardSearchState.index + 1} / ${total}`;
    if (shouldScroll) {
      const active = cardSearchState.hits[cardSearchState.index];
      active?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  function jumpCardSearchHit(delta) {
    const total = cardSearchState.hits.length;
    if (!total) return;
    cardSearchState.index = (cardSearchState.index + delta + total) % total;
    updateActiveCardSearchHit(true);
  }

  // ==================== 手绘荧光笔与简单图形标注引擎 ====================
  const SVG_NS = "http://www.w3.org/2000/svg";
  const drawState = {
    active: false,
    tool: "highlighter", // 'highlighter' | 'pen' | 'rect' | 'ellipse' | 'arrow' | 'line' | 'eraser'
    color: "#FACC15",
    size: "md", // 'sm' | 'md' | 'lg'
    draft: null,
    draftEl: null
  };

  function getDrawStrokeWidth(tool, size) {
    if (tool === "highlighter") {
      return size === "sm" ? 12 : (size === "lg" ? 26 : 18);
    }
    return size === "sm" ? 2 : (size === "lg" ? 5 : 3);
  }

  function buildSmoothPath(points) {
    if (!points || !points.length) return "";
    if (points.length === 1) {
      const [x, y] = points[0];
      return `M ${x} ${y} L ${x + 0.1} ${y + 0.1}`;
    }
    let d = `M ${points[0][0]} ${points[0][1]}`;
    for (let i = 1; i < points.length - 1; i++) {
      const midX = ((points[i][0] + points[i + 1][0]) / 2).toFixed(1);
      const midY = ((points[i][1] + points[i + 1][1]) / 2).toFixed(1);
      d += ` Q ${points[i][0]} ${points[i][1]} ${midX} ${midY}`;
    }
    const last = points[points.length - 1];
    d += ` L ${last[0]} ${last[1]}`;
    return d;
  }

  function buildArrowPath(x1, y1, x2, y2, strokeW) {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const headLen = Math.max(11, strokeW * 4.2);
    const spread = Math.PI / 6.5;
    const ax1 = (x2 - headLen * Math.cos(angle - spread)).toFixed(1);
    const ay1 = (y2 - headLen * Math.sin(angle - spread)).toFixed(1);
    const ax2 = (x2 - headLen * Math.cos(angle + spread)).toFixed(1);
    const ay2 = (y2 - headLen * Math.sin(angle + spread)).toFixed(1);
    return `M ${x1} ${y1} L ${x2} ${y2} M ${ax1} ${ay1} L ${x2} ${y2} L ${ax2} ${ay2}`;
  }

  function createSvgDrawingElement(item) {
    let el;
    const isHighlighter = item.type === "highlighter";

    if (item.type === "highlighter" || item.type === "pen") {
      el = document.createElementNS(SVG_NS, "path");
      el.setAttribute("d", buildSmoothPath(item.points));
      el.setAttribute("fill", "none");
      el.setAttribute("stroke-linecap", "round");
      el.setAttribute("stroke-linejoin", "round");
      if (isHighlighter) {
        el.setAttribute("class", "draw-stroke-highlighter");
        el.setAttribute("stroke-opacity", "0.42");
      } else {
        el.setAttribute("stroke-opacity", "0.94");
      }
    } else if (item.type === "rect") {
      el = document.createElementNS(SVG_NS, "rect");
      el.setAttribute("x", Math.min(item.x1, item.x2).toFixed(1));
      el.setAttribute("y", Math.min(item.y1, item.y2).toFixed(1));
      el.setAttribute("width", Math.abs(item.x2 - item.x1).toFixed(1));
      el.setAttribute("height", Math.abs(item.y2 - item.y1).toFixed(1));
      el.setAttribute("rx", "4");
      el.setAttribute("fill", "none");
      el.setAttribute("stroke-opacity", "0.92");
    } else if (item.type === "ellipse") {
      el = document.createElementNS(SVG_NS, "ellipse");
      el.setAttribute("cx", ((item.x1 + item.x2) / 2).toFixed(1));
      el.setAttribute("cy", ((item.y1 + item.y2) / 2).toFixed(1));
      el.setAttribute("rx", (Math.abs(item.x2 - item.x1) / 2).toFixed(1));
      el.setAttribute("ry", (Math.abs(item.y2 - item.y1) / 2).toFixed(1));
      el.setAttribute("fill", "none");
      el.setAttribute("stroke-opacity", "0.92");
    } else if (item.type === "line") {
      el = document.createElementNS(SVG_NS, "line");
      el.setAttribute("x1", item.x1);
      el.setAttribute("y1", item.y1);
      el.setAttribute("x2", item.x2);
      el.setAttribute("y2", item.y2);
      el.setAttribute("stroke-linecap", "round");
      el.setAttribute("stroke-opacity", "0.92");
    } else if (item.type === "arrow") {
      el = document.createElementNS(SVG_NS, "path");
      el.setAttribute("d", buildArrowPath(item.x1, item.y1, item.x2, item.y2, item.width || 3));
      el.setAttribute("fill", "none");
      el.setAttribute("stroke-linecap", "round");
      el.setAttribute("stroke-linejoin", "round");
      el.setAttribute("stroke-opacity", "0.94");
    } else {
      return null;
    }

    el.setAttribute("stroke", item.color || "#FACC15");
    el.setAttribute("stroke-width", String(item.width || 3));
    if (item.id) el.setAttribute("data-draw-id", item.id);
    return el;
  }

  function collectStageTextIndex() {
    const stage = els.cardReadStage;
    if (!stage) return { entries: [], stageRect: null };
    const stageRect = stage.getBoundingClientRect();
    if (stageRect.width < 20) return { entries: [], stageRect: null };

    const roots = [];
    if (els.cardReadTitle) roots.push(els.cardReadTitle);
    if (els.cardReadSummary && !els.cardReadSummary.classList.contains("hidden")) {
      roots.push(els.cardReadSummary);
    }
    if (els.cardReadContent) roots.push(els.cardReadContent);

    const entries = [];
    let totalOffset = 0;
    for (const root of roots) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
          if (node.parentElement?.closest(".md-html-embed, .katex")) return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        }
      });
      let n;
      while ((n = walker.nextNode())) {
        const len = n.nodeValue.length;
        entries.push({ node: n, start: totalOffset, end: totalOffset + len });
        totalOffset += len;
      }
    }
    return { entries, stageRect };
  }

  function getDrawAnchorBlocks() {
    const stage = els.cardReadStage;
    if (!stage) return [];
    const stageRect = stage.getBoundingClientRect();
    if (stageRect.width < 20) return [];

    const elements = [];
    if (els.cardReadTitle) elements.push(els.cardReadTitle);
    if (els.cardReadSummary && !els.cardReadSummary.classList.contains("hidden")) {
      elements.push(els.cardReadSummary);
    }
    if (els.cardReadContent) {
      els.cardReadContent.querySelectorAll("h1, h2, h3, p, li, blockquote, pre, .md-table-wrap, .md-math-block, .md-html-embed, img.md-image").forEach(el => {
        if (el.tagName === "P" && el.closest("li, blockquote")) return;
        elements.push(el);
      });
    }

    return elements.map((el, idx) => {
      const r = el.getBoundingClientRect();
      return {
        idx,
        left: Math.round((r.left - stageRect.left) * 10) / 10,
        top: Math.round((r.top - stageRect.top) * 10) / 10,
        width: Math.max(1, Math.round(r.width * 10) / 10),
        height: Math.max(1, Math.round(r.height * 10) / 10)
      };
    });
  }

  function attachDrawingAnchor(item) {
    let refX = 0;
    let refY = 0;
    if (Array.isArray(item.points) && item.points.length) {
      refX = item.points[0][0];
      refY = item.points[0][1];
    } else {
      refX = (item.x1 + item.x2) / 2;
      refY = (item.y1 + item.y2) / 2;
    }

    // 优先绑定到落笔点正下方最近的精确文字字符（支持同段落内折行、嵌套列表等）
    const { entries, stageRect } = collectStageTextIndex();
    if (entries.length && stageRect) {
      const range = document.createRange();
      let bestEntry = null;
      let bestNodeDist = Infinity;

      for (const entry of entries) {
        range.selectNodeContents(entry.node);
        const rects = range.getClientRects();
        for (const r of rects) {
          const left = r.left - stageRect.left;
          const top = r.top - stageRect.top;
          const dy = refY < top ? (top - refY) : (refY > top + r.height ? refY - (top + r.height) : 0);
          const dx = refX < left ? (left - refX) : (refX > left + r.width ? refX - (left + r.width) : 0);
          const dist = dy * 3 + dx;
          if (dist < bestNodeDist) {
            bestNodeDist = dist;
            bestEntry = entry;
          }
        }
      }

      if (bestEntry && bestNodeDist < 48) {
        const str = bestEntry.node.nodeValue;
        let bestCharIdx = 0;
        let bestCharRect = null;
        let bestCharDist = Infinity;

        for (let i = 0; i < str.length; i++) {
          if (/\s/.test(str[i]) && i < str.length - 1) continue;
          range.setStart(bestEntry.node, i);
          range.setEnd(bestEntry.node, i + 1);
          const r = range.getBoundingClientRect();
          if (r.width === 0 && r.height === 0) continue;
          const cx = (r.left + r.width / 2) - stageRect.left;
          const cy = (r.top + r.height / 2) - stageRect.top;
          const dist = Math.abs(cy - refY) * 2.5 + Math.abs(cx - refX);
          if (dist < bestCharDist) {
            bestCharDist = dist;
            bestCharIdx = i;
            bestCharRect = r;
          }
        }

        if (bestCharRect) {
          item.anchor = {
            charOffset: bestEntry.start + bestCharIdx,
            originX: Math.round((bestCharRect.left - stageRect.left) * 10) / 10,
            originY: Math.round((bestCharRect.top - stageRect.top) * 10) / 10
          };
          return;
        }
      }
    }

    // 兜底：若画在空白处或图片上，锚定到面积最小（最内层）的块级元素
    const blocks = getDrawAnchorBlocks();
    if (!blocks.length) return;

    let bestBlock = blocks[0];
    let bestScore = Infinity;
    for (const b of blocks) {
      const dy = refY < b.top ? (b.top - refY) : (refY > b.top + b.height ? refY - (b.top + b.height) : 0);
      const dx = refX < b.left ? (b.left - refX) : (refX > b.left + b.width ? refX - (b.left + b.width) : 0);
      const areaPenalty = (b.width * b.height) * 0.00001;
      const score = dy * 2 + dx * 0.25 + areaPenalty;
      if (score < bestScore) {
        bestScore = score;
        bestBlock = b;
      }
    }

    item.anchor = {
      blockIdx: bestBlock.idx,
      originX: bestBlock.left,
      originY: bestBlock.top
    };
  }

  function resolveDrawingCoords(item, blocks, textCtx) {
    const anchor = item?.anchor;
    if (!anchor) return item;

    let dx = 0;
    let dy = 0;
    let resolved = false;

    if (typeof anchor.charOffset === "number" && textCtx.entries.length && textCtx.stageRect) {
      const entry = textCtx.entries.find(e => anchor.charOffset >= e.start && anchor.charOffset < e.end);
      if (entry) {
        const localIdx = anchor.charOffset - entry.start;
        const range = document.createRange();
        range.setStart(entry.node, localIdx);
        range.setEnd(entry.node, localIdx + 1);
        const r = range.getBoundingClientRect();
        if (r.width > 0 || r.height > 0) {
          const curX = r.left - textCtx.stageRect.left;
          const curY = r.top - textCtx.stageRect.top;
          dx = curX - anchor.originX;
          dy = curY - anchor.originY;
          resolved = true;
        }
      }
    }

    if (!resolved && typeof anchor.blockIdx === "number" && blocks.length) {
      const cur = blocks[anchor.blockIdx];
      if (cur) {
        dx = cur.left - anchor.originX;
        dy = cur.top - anchor.originY;
        resolved = true;
      }
    }

    if (!resolved || (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5)) return item;

    if (Array.isArray(item.points)) {
      return {
        ...item,
        points: item.points.map(([px, py]) => [Math.round((px + dx) * 10) / 10, Math.round((py + dy) * 10) / 10])
      };
    }
    return {
      ...item,
      x1: Math.round((item.x1 + dx) * 10) / 10,
      y1: Math.round((item.y1 + dy) * 10) / 10,
      x2: Math.round((item.x2 + dx) * 10) / 10,
      y2: Math.round((item.y2 + dy) * 10) / 10
    };
  }

  function renderCardDrawings(card = getActiveCard()) {
    const svg = els.cardDrawLayer;
    if (!svg) return;
    svg.innerHTML = "";
    const list = Array.isArray(card?.drawings) ? card.drawings : [];
    if (!list.length) return;
    const blocks = getDrawAnchorBlocks();
    const textCtx = collectStageTextIndex();
    list.forEach(item => {
      const resolved = resolveDrawingCoords(item, blocks, textCtx);
      const el = createSvgDrawingElement(resolved);
      if (el) svg.appendChild(el);
    });
  }

  function setDrawMode(enabled) {
    drawState.active = !!enabled;
    drawState.draft = null;
    drawState.draftEl = null;
    els.drawToolbar?.classList.toggle("hidden", !drawState.active);
    els.btnToggleDraw?.classList.toggle("active-draw", drawState.active);
    els.cardDrawLayer?.classList.toggle("drawing-active", drawState.active);
    els.cardDrawLayer?.classList.toggle("eraser-mode", drawState.active && drawState.tool === "eraser");
    if (drawState.active) {
      hideAllAnnotationOverlays();
    }
  }

  function getStagePoint(e) {
    const rect = els.cardReadStage.getBoundingClientRect();
    return [
      Math.round((e.clientX - rect.left) * 10) / 10,
      Math.round((e.clientY - rect.top) * 10) / 10
    ];
  }

  function initCardDrawingEvents() {
    const svg = els.cardDrawLayer;
    if (!svg) return;

    els.btnToggleDraw.addEventListener("click", () => {
      if (state.isEditingCard || !state.activeCardId) return;
      setDrawMode(!drawState.active);
      if (drawState.active) {
        showToast("已开启手绘模式：可自由使用荧光笔或绘制图形");
      }
    });

    els.btnDrawDone.addEventListener("click", () => setDrawMode(false));

    els.drawToolGroup.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-tool]");
      if (!btn) return;
      drawState.tool = btn.dataset.tool;
      els.drawToolGroup.querySelectorAll("button").forEach(b => b.classList.toggle("active", b === btn));
      svg.classList.toggle("eraser-mode", drawState.active && drawState.tool === "eraser");
    });

    els.drawColorGroup.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-color]");
      if (!btn) return;
      drawState.color = btn.dataset.color;
      els.drawColorGroup.querySelectorAll("button").forEach(b => b.classList.toggle("active", b === btn));
    });

    els.drawSizeGroup.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-size]");
      if (!btn) return;
      drawState.size = btn.dataset.size;
      els.drawSizeGroup.querySelectorAll("button").forEach(b => b.classList.toggle("active", b === btn));
    });

    const undoLastDrawing = () => {
      const card = getActiveCard();
      if (!card || !Array.isArray(card.drawings) || !card.drawings.length) return;
      card.drawings.pop();
      card.updatedAt = new Date().toISOString();
      saveData();
      renderCardDrawings(card);
    };

    els.btnDrawUndo.addEventListener("click", undoLastDrawing);

    els.btnDrawClear.addEventListener("click", () => {
      const card = getActiveCard();
      if (!card || !Array.isArray(card.drawings) || !card.drawings.length) return;
      if (confirm("确定清空当前密文板上的全部手绘与图形吗？")) {
        card.drawings = [];
        card.updatedAt = new Date().toISOString();
        saveData();
        renderCardDrawings(card);
        showToast("已清空本卡手绘标注");
      }
    });

    svg.addEventListener("pointerdown", (e) => {
      if (!drawState.active || e.button !== 0) return;
      const card = getActiveCard();
      if (!card) return;

      // 橡皮擦模式：点击任意手绘/图形直接删除
      if (drawState.tool === "eraser") {
        const hit = e.target.closest("[data-draw-id]");
        if (hit && Array.isArray(card.drawings)) {
          const targetId = hit.getAttribute("data-draw-id");
          card.drawings = card.drawings.filter(d => d.id !== targetId);
          card.updatedAt = new Date().toISOString();
          saveData();
          renderCardDrawings(card);
        }
        return;
      }

      e.preventDefault();
      svg.setPointerCapture(e.pointerId);
      const [x, y] = getStagePoint(e);
      const width = getDrawStrokeWidth(drawState.tool, drawState.size);

      if (drawState.tool === "highlighter" || drawState.tool === "pen") {
        drawState.draft = {
          id: generateId("drw"),
          type: drawState.tool,
          color: drawState.color,
          width,
          points: [[x, y]]
        };
      } else {
        drawState.draft = {
          id: generateId("drw"),
          type: drawState.tool,
          color: drawState.color,
          width,
          x1: x,
          y1: y,
          x2: x,
          y2: y
        };
      }

      drawState.draftEl = createSvgDrawingElement(drawState.draft);
      if (drawState.draftEl) svg.appendChild(drawState.draftEl);
    });

    svg.addEventListener("pointermove", (e) => {
      if (!drawState.active || !drawState.draft || !drawState.draftEl) return;
      e.preventDefault();
      const [x, y] = getStagePoint(e);
      const d = drawState.draft;

      if (d.type === "highlighter" || d.type === "pen") {
        const last = d.points[d.points.length - 1];
        if (Math.hypot(x - last[0], y - last[1]) < 2.2) return;
        d.points.push([x, y]);
        drawState.draftEl.setAttribute("d", buildSmoothPath(d.points));
      } else {
        d.x2 = x;
        d.y2 = y;
        if (d.type === "rect") {
          drawState.draftEl.setAttribute("x", Math.min(d.x1, d.x2).toFixed(1));
          drawState.draftEl.setAttribute("y", Math.min(d.y1, d.y2).toFixed(1));
          drawState.draftEl.setAttribute("width", Math.abs(d.x2 - d.x1).toFixed(1));
          drawState.draftEl.setAttribute("height", Math.abs(d.y2 - d.y1).toFixed(1));
        } else if (d.type === "ellipse") {
          drawState.draftEl.setAttribute("cx", ((d.x1 + d.x2) / 2).toFixed(1));
          drawState.draftEl.setAttribute("cy", ((d.y1 + d.y2) / 2).toFixed(1));
          drawState.draftEl.setAttribute("rx", (Math.abs(d.x2 - d.x1) / 2).toFixed(1));
          drawState.draftEl.setAttribute("ry", (Math.abs(d.y2 - d.y1) / 2).toFixed(1));
        } else if (d.type === "line") {
          drawState.draftEl.setAttribute("x2", d.x2);
          drawState.draftEl.setAttribute("y2", d.y2);
        } else if (d.type === "arrow") {
          drawState.draftEl.setAttribute("d", buildArrowPath(d.x1, d.y1, d.x2, d.y2, d.width));
        }
      }
    });

    const finishStroke = () => {
      if (!drawState.draft) return;
      const finished = drawState.draft;
      drawState.draft = null;
      drawState.draftEl = null;

      const card = getActiveCard();
      if (!card) return;

      // 忽略极小的误触图形
      const isTinyShape =
        finished.type !== "highlighter" &&
        finished.type !== "pen" &&
        Math.hypot(finished.x2 - finished.x1, finished.y2 - finished.y1) < 6;
      if (isTinyShape) {
        renderCardDrawings(card);
        return;
      }

      attachDrawingAnchor(finished);
      if (!Array.isArray(card.drawings)) card.drawings = [];
      card.drawings.push(finished);
      card.updatedAt = new Date().toISOString();
      saveData();
    };

    svg.addEventListener("pointerup", finishStroke);
    svg.addEventListener("pointercancel", finishStroke);

    document.addEventListener("keydown", (e) => {
      if (drawState.active && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        undoLastDrawing();
      }
    });
  }

  // ==================== 文字积雪动画引擎（贴合字形 · 等速堆积 · 无上限） ====================
  const textSnow = {
    enabled: localStorage.getItem(SNOW_ACC_KEY) !== "false",
    rafId: null,
    shelves: [],
    flakes: [],
    width: 0,
    height: 0,
    lastTs: 0
  };

  const glyphProfileCache = new Map();
  let glyphScratchCanvas = null;
  let glyphScratchCtx = null;

  function getGlyphTopProfile(font, ch) {
    const key = `${font}|${ch}`;
    if (glyphProfileCache.has(key)) return glyphProfileCache.get(key);

    if (!glyphScratchCanvas) {
      glyphScratchCanvas = document.createElement("canvas");
      glyphScratchCanvas.width = 72;
      glyphScratchCanvas.height = 72;
      glyphScratchCtx = glyphScratchCanvas.getContext("2d", { willReadFrequently: true });
    }

    const ctx = glyphScratchCtx;
    if (!ctx) return null;

    ctx.clearRect(0, 0, 72, 72);
    ctx.font = font;
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#000000";

    const w = Math.min(66, Math.max(2, Math.ceil(ctx.measureText(ch).width)));
    const midY = 36;
    ctx.fillText(ch, 2, midY);

    const imgData = ctx.getImageData(2, 0, w, 72).data;
    const offsets = new Array(w);
    let hasInk = false;

    for (let x = 0; x < w; x++) {
      let topOffset = null;
      for (let y = 0; y < 72; y++) {
        const alpha = imgData[(y * w + x) * 4 + 3];
        if (alpha > 28) {
          topOffset = y - midY;
          hasInk = true;
          break;
        }
      }
      offsets[x] = topOffset;
    }

    const result = hasInk ? { w, offsets } : null;
    glyphProfileCache.set(key, result);
    return result;
  }

  function syncSnowToggleUi() {
    if (els.btnSnowToggle) {
      els.btnSnowToggle.classList.toggle("active-snow", textSnow.enabled);
      els.btnSnowToggle.setAttribute("aria-pressed", textSnow.enabled ? "true" : "false");
      els.btnSnowToggle.title = textSnow.enabled ? "下雪与文字积雪：已开启（点击关闭）" : "下雪与文字积雪：已关闭（点击开启）";
    }
    if (els.btnSnowClear && !state.isEditingCard && !els.cardModal.classList.contains("hidden")) {
      els.btnSnowClear.classList.toggle("hidden", !textSnow.enabled);
    }
  }

  function collectTextSnowShelves() {
    const stage = els.cardReadStage;
    const canvas = els.textSnowCanvas;
    if (!stage || !canvas) return;

    const stageRect = stage.getBoundingClientRect();
    if (stageRect.width < 40 || stageRect.height < 40) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    textSnow.width = Math.ceil(stage.scrollWidth);
    textSnow.height = Math.ceil(stage.scrollHeight);
    canvas.width = Math.floor(textSnow.width * dpr);
    canvas.height = Math.floor(textSnow.height * dpr);
    const ctx = canvas.getContext("2d");
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const targets = [];
    if (els.cardReadTitle) targets.push(els.cardReadTitle);
    if (els.cardReadSummary && !els.cardReadSummary.classList.contains("hidden")) {
      targets.push(els.cardReadSummary);
    }
    if (els.cardReadContent) {
      els.cardReadContent.querySelectorAll("h1, h2, h3, p, li, blockquote, pre").forEach(el => {
        if (!el.closest(".md-html-embed, .katex")) targets.push(el);
      });
    }

    // 收集每个非空白字符的精确轮廓切片，并按视觉行聚合
    const charSlices = [];
    const range = document.createRange();
    let totalChars = 0;

    for (const el of targets) {
      if (totalChars >= 3600) break;
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
          if (node.parentElement?.closest(".md-html-embed, .katex")) return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        }
      });

      let textNode;
      while ((textNode = walker.nextNode())) {
        if (totalChars >= 3600) break;
        const parentEl = textNode.parentElement || el;
        const cs = window.getComputedStyle(parentEl);
        const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        const str = textNode.nodeValue;

        for (let i = 0; i < str.length; i++) {
          if (totalChars >= 3600) break;
          const ch = str[i];
          if (/\s/.test(ch)) continue;

          range.setStart(textNode, i);
          range.setEnd(textNode, i + 1);
          const rects = range.getClientRects();
          if (!rects.length) continue;
          const r = rects[0];
          if (r.width < 1 || r.height < 4) continue;

          const profile = getGlyphTopProfile(font, ch);
          if (!profile) continue;

          charSlices.push({
            left: r.left - stageRect.left,
            right: r.right - stageRect.left,
            midY: (r.top + r.height / 2) - stageRect.top,
            profile
          });
          totalChars++;
        }
      }
    }

    if (!charSlices.length) {
      textSnow.shelves = [];
      return;
    }

    // 按视觉行分组（midY 相近的归为同一行）
    charSlices.sort((a, b) => a.midY - b.midY || a.left - b.left);
    const lines = [];
    for (const slice of charSlices) {
      const lastLine = lines[lines.length - 1];
      if (lastLine && Math.abs(lastLine.midY - slice.midY) < 6) {
        lastLine.slices.push(slice);
        lastLine.minLeft = Math.min(lastLine.minLeft, slice.left);
        lastLine.maxRight = Math.max(lastLine.maxRight, slice.right);
      } else {
        lines.push({
          midY: slice.midY,
          minLeft: slice.left,
          maxRight: slice.right,
          slices: [slice]
        });
      }
    }

    const binSize = 2;
    const shelves = lines.map(line => {
      const left = Math.max(0, Math.floor(line.minLeft));
      const right = Math.ceil(line.maxRight);
      const binCount = Math.max(1, Math.ceil((right - left) / binSize));
      const baseY = new Float32Array(binCount);
      baseY.fill(NaN);

      for (const s of line.slices) {
        const bStart = Math.max(0, Math.floor((s.left - left) / binSize));
        const bEnd = Math.min(binCount - 1, Math.floor((s.right - left) / binSize));
        const span = Math.max(0.5, s.right - s.left);

        for (let b = bStart; b <= bEnd; b++) {
          const bx = left + b * binSize + binSize * 0.5;
          const u = Math.min(1, Math.max(0, (bx - s.left) / span));
          const col = Math.min(s.profile.w - 1, Math.floor(u * s.profile.w));
          const offset = s.profile.offsets[col];
          if (offset !== null) {
            const y = s.midY + offset;
            if (Number.isNaN(baseY[b]) || y < baseY[b]) {
              baseY[b] = y;
            }
          }
        }
      }

      const inkedBins = [];
      for (let b = 0; b < binCount; b++) {
        if (!Number.isNaN(baseY[b])) inkedBins.push(b);
      }

      return {
        left,
        right,
        midY: line.midY,
        binSize,
        baseY,
        snowH: new Float32Array(binCount),
        inkedBins
      };
    }).filter(sh => sh.inkedBins.length > 0);

    textSnow.shelves = shelves;
  }

  function pickVisibleShelf(curTop, curBottom) {
    const visible = [];
    for (let i = 0; i < textSnow.shelves.length; i++) {
      const sh = textSnow.shelves[i];
      if (sh.midY >= curTop + 6 && sh.midY <= curBottom - 4) {
        visible.push(i);
      }
    }
    if (!visible.length) return -1;
    return visible[Math.floor(Math.random() * visible.length)];
  }

  function spawnReadingFlake(viewTop, viewHeight, randomProgress = false) {
    const curBottom = viewTop + viewHeight;
    const shelfIdx = pickVisibleShelf(viewTop, curBottom);

    if (shelfIdx !== -1) {
      const sh = textSnow.shelves[shelfIdx];
      const targetBin = sh.inkedBins[Math.floor(Math.random() * sh.inkedBins.length)];
      const targetX = sh.left + targetBin * sh.binSize + sh.binSize * 0.5;
      const targetY = sh.baseY[targetBin];
      const dropDist = 42 + Math.random() * 96;
      const startY = targetY - dropDist;
      const y = randomProgress ? (startY + Math.random() * dropDist * 0.9) : startY;
      return {
        x: targetX,
        y,
        targetShelfIdx: shelfIdx,
        targetBin,
        r: 1.0 + Math.random() * 1.4,
        vy: 34 + Math.random() * 28,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.65 + Math.random() * 0.32
      };
    }

    return {
      x: Math.random() * Math.max(200, textSnow.width),
      y: viewTop - 8,
      targetShelfIdx: -1,
      targetBin: -1,
      r: 1.0 + Math.random() * 1.4,
      vy: 34 + Math.random() * 28,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.55 + Math.random() * 0.35
    };
  }

  function stopTextSnow() {
    if (textSnow.rafId) {
      cancelAnimationFrame(textSnow.rafId);
      textSnow.rafId = null;
    }
    textSnow.flakes = [];
    textSnow.shelves = [];
    if (els.textSnowCanvas) {
      const ctx = els.textSnowCanvas.getContext("2d");
      if (ctx) ctx.clearRect(0, 0, els.textSnowCanvas.width, els.textSnowCanvas.height);
      els.textSnowCanvas.classList.add("hidden");
    }
  }

  function clearAllTextSnow() {
    textSnow.shelves.forEach(sh => {
      sh.snowH.fill(0);
    });
    notifyPetEvent("clearSnow");
    showToast("已清理当前密文板积雪");
  }

  function startTextSnow() {
    stopTextSnow();
    if (!textSnow.enabled || state.isEditingCard || !state.activeCardId) return;
    if (els.cardModal.classList.contains("hidden")) return;

    const canvas = els.textSnowCanvas;
    const view = els.cardReadView;
    if (!canvas || !view) return;

    canvas.classList.remove("hidden");
    collectTextSnowShelves();

    const viewTop = view.scrollTop;
    const viewH = Math.max(300, view.clientHeight);
    textSnow.flakes = Array.from({ length: 76 }, () => spawnReadingFlake(viewTop, viewH, true));
    textSnow.lastTs = performance.now();

    const step = (ts) => {
      if (!textSnow.enabled || state.isEditingCard || els.cardModal.classList.contains("hidden")) {
        stopTextSnow();
        return;
      }

      const dt = Math.min(0.05, Math.max(0.008, (ts - textSnow.lastTs) / 1000));
      textSnow.lastTs = ts;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const curTop = view.scrollTop;
      const curH = Math.max(300, view.clientHeight);
      const curBottom = curTop + curH + 12;
      const isDark = document.documentElement.getAttribute("data-theme") === "dark";

      ctx.clearRect(0, 0, textSnow.width, textSnow.height);

      // 1. 落雪粒子：等概率分配到当前可见的每一行文字上，保证每行堆积速度一致
      for (let i = 0; i < textSnow.flakes.length; i++) {
        const f = textSnow.flakes[i];
        f.y += f.vy * dt;
        const drawX = f.x + Math.sin(ts * 0.002 + f.phase) * 2.2;

        if (f.targetShelfIdx >= 0 && f.targetShelfIdx < textSnow.shelves.length) {
          const sh = textSnow.shelves[f.targetShelfIdx];
          const b = f.targetBin;
          const surfaceY = sh.baseY[b] - sh.snowH[b];
          if (f.y >= surfaceY) {
            const add = 1.15 + Math.random() * 0.65;
            sh.snowH[b] += add;
            if (b > 0 && !Number.isNaN(sh.baseY[b - 1])) sh.snowH[b - 1] += add * 0.55;
            if (b < sh.snowH.length - 1 && !Number.isNaN(sh.baseY[b + 1])) sh.snowH[b + 1] += add * 0.55;
            textSnow.flakes[i] = spawnReadingFlake(curTop, curH, false);
            continue;
          }
        } else if (f.y > curBottom) {
          textSnow.flakes[i] = spawnReadingFlake(curTop, curH, false);
          continue;
        }

        ctx.beginPath();
        ctx.arc(drawX, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha})`;
        ctx.fill();
      }

      // 2. 绘制贴合字形的纯白积雪（无描边，无高度上限）
      ctx.fillStyle = isDark ? "rgba(240, 248, 255, 0.92)" : "rgba(255, 255, 255, 0.95)";

      for (let s = 0; s < textSnow.shelves.length; s++) {
        const sh = textSnow.shelves[s];
        if (sh.midY < curTop - 40 || sh.midY > curBottom + 30) continue;

        const len = sh.snowH.length;
        let b = 0;
        while (b < len) {
          if (Number.isNaN(sh.baseY[b]) || sh.snowH[b] <= 0.15) {
            b++;
            continue;
          }
          const runStart = b;
          while (b < len && !Number.isNaN(sh.baseY[b]) && sh.snowH[b] > 0.15) {
            b++;
          }
          const runEnd = b - 1;

          ctx.beginPath();
          // 上轮廓：贴合每个字符顶部 + 积雪厚度
          const x0 = sh.left + runStart * sh.binSize;
          ctx.moveTo(x0, sh.baseY[runStart] + 0.8);
          for (let k = runStart; k <= runEnd; k++) {
            const x = sh.left + k * sh.binSize + sh.binSize * 0.5;
            const y = sh.baseY[k] - sh.snowH[k];
            ctx.lineTo(x, y);
          }
          const xLast = sh.left + (runEnd + 1) * sh.binSize;
          ctx.lineTo(xLast, sh.baseY[runEnd] + 0.8);
          // 下轮廓：严格贴合字形顶部轮廓返回，不覆盖字心
          for (let k = runEnd; k >= runStart; k--) {
            const x = sh.left + k * sh.binSize + sh.binSize * 0.5;
            ctx.lineTo(x, sh.baseY[k] + 0.8);
          }
          ctx.closePath();
          ctx.fill();
        }
      }

      textSnow.rafId = requestAnimationFrame(step);
    };

    textSnow.rafId = requestAnimationFrame(step);
  }

  function initTextSnowToggle() {
    syncSnowToggleUi();
    if (els.btnSnowToggle) {
      els.btnSnowToggle.addEventListener("click", () => {
        textSnow.enabled = !textSnow.enabled;
        localStorage.setItem(SNOW_ACC_KEY, textSnow.enabled ? "true" : "false");
        syncSnowToggleUi();
        if (textSnow.enabled) {
          bgSnowControl.start();
          if (!els.cardModal.classList.contains("hidden") && !state.isEditingCard) {
            startTextSnow();
          }
          showToast("已开启下雪与文字积雪");
        } else {
          bgSnowControl.stop();
          stopTextSnow();
          showToast("已关闭下雪");
        }
      });
    }

    if (els.btnSnowClear) {
      els.btnSnowClear.addEventListener("click", () => {
        if (!textSnow.enabled || state.isEditingCard || !state.activeCardId) return;
        clearAllTextSnow();
      });
    }
  }

  // ==================== 阅读纸张质感切换 ====================
  const PAPER_LABEL = {
    clean: "纯净",
    ebook: "电子书",
    grid: "方格练习簿",
    ruled: "横线手记",
    sami: "萨米拓片"
  };

  function applyPaperStyle(paper) {
    const valid = PAPER_LABEL[paper] ? paper : "clean";
    if (els.cardReadView) {
      els.cardReadView.setAttribute("data-paper", valid);
    }
    if (els.paperStyleBar) {
      els.paperStyleBar.querySelectorAll("button[data-paper]").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.paper === valid);
      });
    }
    localStorage.setItem(PAPER_STYLE_KEY, valid);
  }

  function initPaperStyle() {
    const saved = localStorage.getItem(PAPER_STYLE_KEY) || "clean";
    applyPaperStyle(saved);
    if (els.btnTogglePaper && els.paperStyleBar) {
      els.btnTogglePaper.addEventListener("click", () => {
        if (state.isEditingCard || !state.activeCardId) return;
        const willOpen = els.paperStyleBar.classList.contains("hidden");
        els.paperStyleBar.classList.toggle("hidden", !willOpen);
        els.btnTogglePaper.classList.toggle("active-draw", willOpen);
      });

      els.paperStyleBar.addEventListener("click", (e) => {
        const btn = e.target.closest("button[data-paper]");
        if (!btn) return;
        const paper = btn.dataset.paper;
        applyPaperStyle(paper);
        showToast(`已切换为「${PAPER_LABEL[paper] || "纯净"}」纸张`);
      });
    }
  }

  // ==================== 密文板弹窗拖动缩放 ====================
  function restoreCardModalSize() {
    if (!els.cardModalPanel) return;
    try {
      const saved = JSON.parse(localStorage.getItem(MODAL_SIZE_KEY) || "null");
      if (saved && saved.width) {
        els.cardModalPanel.style.width = `${Math.min(saved.width, Math.floor(window.innerWidth * 0.96))}px`;
      }
      if (saved && saved.height) {
        els.cardModalPanel.style.height = `${Math.min(saved.height, Math.floor(window.innerHeight * 0.94))}px`;
      }
    } catch {
      // ignore
    }
  }

  function initCardModalResize() {
    const panel = els.cardModalPanel;
    if (!panel) return;
    const handles = panel.querySelectorAll(".resize-handle");
    let resizing = null;

    handles.forEach(handle => {
      handle.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const dir = handle.dataset.resize;
        const rect = panel.getBoundingClientRect();
        resizing = {
          dir,
          startX: e.clientX,
          startY: e.clientY,
          startW: rect.width,
          startH: rect.height
        };
        handle.setPointerCapture(e.pointerId);
        document.body.style.userSelect = "none";
      });

      handle.addEventListener("pointermove", (e) => {
        if (!resizing) return;
        const dx = e.clientX - resizing.startX;
        const dy = e.clientY - resizing.startY;
        const minW = Math.min(420, window.innerWidth * 0.9);
        const maxW = window.innerWidth * 0.96;
        const minH = 360;
        const maxH = window.innerHeight * 0.94;

        // 弹窗居中显示，单侧拖动乘以 2 让边缘紧跟鼠标指针
        if (resizing.dir === "e" || resizing.dir === "se") {
          const nextW = Math.max(minW, Math.min(maxW, Math.round(resizing.startW + dx * 2)));
          panel.style.width = `${nextW}px`;
        }
        if (resizing.dir === "s" || resizing.dir === "se") {
          const nextH = Math.max(minH, Math.min(maxH, Math.round(resizing.startH + dy * 2)));
          panel.style.height = `${nextH}px`;
        }
        if (!state.isEditingCard && !els.cardModal.classList.contains("hidden")) {
          renderCardDrawings(getActiveCard());
        }
      });

      const finishResize = () => {
        if (!resizing) return;
        resizing = null;
        document.body.style.userSelect = "";
        const rect = panel.getBoundingClientRect();
        localStorage.setItem(MODAL_SIZE_KEY, JSON.stringify({
          width: Math.round(rect.width),
          height: Math.round(rect.height)
        }));
        if (!state.isEditingCard && !els.cardModal.classList.contains("hidden")) {
          renderCardDrawings(getActiveCard());
          if (textSnow.enabled) collectTextSnowShelves();
        }
      };

      handle.addEventListener("pointerup", finishResize);
      handle.addEventListener("pointercancel", finishResize);

      if (handle.dataset.resize === "se") {
        handle.addEventListener("dblclick", () => {
          panel.style.width = "";
          panel.style.height = "";
          localStorage.removeItem(MODAL_SIZE_KEY);
          if (!state.isEditingCard && !els.cardModal.classList.contains("hidden")) {
            requestAnimationFrame(() => {
              renderCardDrawings(getActiveCard());
              if (textSnow.enabled) collectTextSnowShelves();
            });
          }
          showToast("已恢复默认窗口大小");
        });
      }
    });
  }

  // ==================== 划词批注 & 悬停显示 ====================
  let pendingAnnotation = null; // { mode: 'create'|'edit', annId?, quote, rect }
  let activeTooltipAnnId = null;
  let activeTooltipOccIdx = null;
  let tooltipHideTimer = null;

  function hideSelectionBtn() {
    els.selectionAnnotBtn.classList.add("hidden");
  }

  function hideAnnotationEditor() {
    els.annotationEditor.classList.add("hidden");
    pendingAnnotation = null;
  }

  function hideAnnotationTooltip() {
    clearTimeout(tooltipHideTimer);
    els.annotationTooltip.classList.add("hidden");
    activeTooltipAnnId = null;
    activeTooltipOccIdx = null;
  }

  function hideAllAnnotationOverlays() {
    hideSelectionBtn();
    hideAnnotationEditor();
    hideAnnotationTooltip();
  }

  function positionFloatingEl(el, anchorRect, preferAbove = true) {
    el.classList.remove("hidden");
    const elRect = el.getBoundingClientRect();
    const pad = 10;

    let left = anchorRect.left + anchorRect.width / 2 - elRect.width / 2;
    left = Math.max(pad, Math.min(window.innerWidth - elRect.width - pad, left));

    let top = preferAbove ? (anchorRect.top - elRect.height - 8) : (anchorRect.bottom + 8);
    if (preferAbove && top < pad) {
      top = anchorRect.bottom + 8;
    }
    if (top + elRect.height > window.innerHeight - pad) {
      top = Math.max(pad, window.innerHeight - elRect.height - pad);
    }

    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(top)}px`;
  }

  function getAnnotationColorIndex(quote) {
    const str = String(quote || "").trim();
    let hash = 2166136261;
    for (let i = 0; i < str.length; i++) {
      hash ^= str.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0) % 10;
  }

  function applyCardAnnotations(container, annotations) {
    if (!container || !Array.isArray(annotations) || !annotations.length) return;

    annotations.forEach(ann => {
      const quote = String(ann?.quote || "").trim();
      if (!quote) return;
      const colorIdx = String(getAnnotationColorIndex(quote));

      // 收集尚未被标记的纯文本节点
      const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          if (!node.nodeValue) return NodeFilter.FILTER_REJECT;
          if (node.parentElement?.closest("mark.md-annotation, .md-html-embed, .katex")) {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        }
      });

      const nodes = [];
      let fullText = "";
      let cur;
      while ((cur = walker.nextNode())) {
        const start = fullText.length;
        fullText += cur.nodeValue;
        nodes.push({ node: cur, start, end: fullText.length });
      }

      // 匹配本密文板下全部相同字段，同时跳过手动单独删除过的出现位置
      const excluded = new Set(Array.isArray(ann.excludedOccurrences) ? ann.excludedOccurrences : []);
      const matches = [];
      let searchFrom = 0;
      let occIdx = 0;
      while (searchFrom <= fullText.length - quote.length) {
        const idx = fullText.indexOf(quote, searchFrom);
        if (idx === -1) break;
        if (!excluded.has(occIdx)) {
          matches.push({ start: idx, end: idx + quote.length, occIdx });
        }
        occIdx++;
        searchFrom = idx + quote.length;
      }

      if (!matches.length) return;

      // 逆序包裹所有匹配项，确保文本节点拆分不影响前面偏移量
      for (let m = matches.length - 1; m >= 0; m--) {
        const { start: matchIdx, end: matchEnd, occIdx: curOcc } = matches[m];
        for (let i = nodes.length - 1; i >= 0; i--) {
          const item = nodes[i];
          if (item.end <= matchIdx || item.start >= matchEnd) continue;

          const sliceStart = Math.max(0, matchIdx - item.start);
          const sliceEnd = Math.min(item.node.nodeValue.length, matchEnd - item.start);
          if (sliceStart >= sliceEnd) continue;

          const targetNode = sliceStart > 0 ? item.node.splitText(sliceStart) : item.node;
          if (sliceEnd - sliceStart < targetNode.nodeValue.length) {
            targetNode.splitText(sliceEnd - sliceStart);
          }

          const mark = document.createElement("mark");
          mark.className = "md-annotation";
          mark.dataset.annId = ann.id;
          mark.dataset.occIdx = String(curOcc);
          mark.setAttribute("data-ann-color", colorIdx);
          mark.tabIndex = 0;
          targetNode.parentNode.insertBefore(mark, targetNode);
          mark.appendChild(targetNode);
        }
      }
    });
  }

  function refreshActiveCardAnnotationsView() {
    const card = getActiveCard();
    if (!card || state.isEditingCard) return;
    els.cardReadContent.innerHTML = renderMarkdownBlocks(card.content);
    applyCardAnnotations(els.cardReadContent, card.annotations || []);
    hydrateGitHubImages(els.cardReadContent);
    hydrateGitHubEmbeds(els.cardReadContent);
    renderCardDrawings(card);
    if (textSnow.enabled) {
      requestAnimationFrame(() => collectTextSnowShelves());
    }
  }

  function openAnnotationEditorPopover(payload) {
    pendingAnnotation = payload;
    hideSelectionBtn();
    hideAnnotationTooltip();
    els.annotationEditorQuote.textContent = `「${payload.quote}」`;
    els.annotationEditorInput.value = payload.initialNote || "";
    positionFloatingEl(els.annotationEditor, payload.rect, false);
    setTimeout(() => els.annotationEditorInput.focus(), 20);
  }

  function handleSaveAnnotation() {
    if (!pendingAnnotation) return;
    const card = getActiveCard();
    if (!card) return;
    const note = els.annotationEditorInput.value.trim();
    if (!note) {
      showToast("请填写批注内容");
      els.annotationEditorInput.focus();
      return;
    }

    if (!Array.isArray(card.annotations)) card.annotations = [];
    const now = new Date().toISOString();

    if (pendingAnnotation.mode === "edit" && pendingAnnotation.annId) {
      const idx = card.annotations.findIndex(a => a.id === pendingAnnotation.annId);
      if (idx !== -1) {
        card.annotations[idx] = { ...card.annotations[idx], note, updatedAt: now };
      }
      showToast("批注已更新");
    } else {
      card.annotations.push({
        id: generateId("ann"),
        quote: pendingAnnotation.quote,
        note,
        createdAt: now
      });
      showToast("已添加批注，并同步至本密文板全部相同字段");
    }

    card.updatedAt = now;
    saveData();
    hideAnnotationEditor();
    window.getSelection()?.removeAllRanges();
    refreshActiveCardAnnotationsView();
  }

  function showAnnotationTooltipForMark(markEl) {
    const annId = markEl?.dataset?.annId;
    const card = getActiveCard();
    if (!annId || !card || !Array.isArray(card.annotations)) return;
    const ann = card.annotations.find(a => a.id === annId);
    if (!ann) return;

    clearTimeout(tooltipHideTimer);
    activeTooltipAnnId = annId;
    activeTooltipOccIdx = markEl.dataset.occIdx !== undefined ? Number(markEl.dataset.occIdx) : null;
    els.annotationTooltip.setAttribute("data-ann-color", String(getAnnotationColorIndex(ann.quote)));
    els.annotationTooltipBody.textContent = ann.note;
    els.annotationTooltipTime.textContent = formatDate(ann.updatedAt || ann.createdAt, true);
    positionFloatingEl(els.annotationTooltip, markEl.getBoundingClientRect(), true);
  }

  function scheduleHideAnnotationTooltip() {
    clearTimeout(tooltipHideTimer);
    tooltipHideTimer = setTimeout(() => {
      hideAnnotationTooltip();
    }, 180);
  }

  function handleSaveCard(e) {
    e.preventDefault();
    const title = els.cardInputTitle.value.trim();
    const domain = els.cardInputDomain.value === "life" ? "life" : "work";
    const category = els.cardInputCategory.value.trim() || "未分类";
    const scope = els.cardInputScope.value === "project" ? "project" : "general";
    const summary = els.cardInputSummary.value.trim();
    const tags = parseTags(els.cardInputTags.value);
    const content = els.cardInputContent.value.trim();

    if (!title) {
      showToast("请填写密文标题");
      els.cardInputTitle.focus();
      return;
    }

    const now = new Date().toISOString();
    if (state.activeCardId) {
      const idx = state.data.cards.findIndex(c => c.id === state.activeCardId);
      if (idx !== -1) {
        state.data.cards[idx] = {
          ...state.data.cards[idx],
          domain,
          title,
          category,
          scope,
          summary,
          tags,
          content,
          updatedAt: now
        };
      }
      saveData();
      renderAll();
      openCardModal(state.activeCardId, false);
      showToast("密文板已更新");
    } else {
      const newCard = {
        id: generateId("card"),
        domain,
        title,
        category,
        scope,
        summary,
        tags,
        content,
        pinned: false,
        createdAt: now,
        updatedAt: now
      };
      state.data.cards.unshift(newCard);
      saveData();
      if (state.domain !== domain) {
        state.domain = domain;
        state.selectedCategory = "全部";
        state.expandedCategory = null;
        state.selectedScope = "all";
        syncDomainUi();
      }
      if (state.view !== "knowledge") {
        switchView("knowledge");
      }
      renderAll();
      closeCardModal();
      showToast(`已刻录至「${DOMAIN_LABEL[domain]} · ${SCOPE_LABEL[scope]}」`);
      notifyPetEvent("save");
    }
  }

  // ==================== 随笔操作逻辑 ====================
  function handlePublishEssay() {
    const title = els.essayTitleInput.value.trim();
    const content = els.essayContentInput.value.trim();
    const tags = parseTags(els.essayTagsInput.value);

    if (!content) {
      showToast("先写下观测内容再发布吧");
      els.essayContentInput.focus();
      return;
    }

    const newEssay = {
      id: generateId("essay"),
      domain: state.domain,
      title,
      mood: state.composerMood,
      tags,
      content,
      createdAt: new Date().toISOString()
    };

    state.data.essays.unshift(newEssay);
    saveData();

    els.essayTitleInput.value = "";
    els.essayContentInput.value = "";
    els.essayTagsInput.value = "";

    renderAll();
    showToast("冰原随笔已发布");
    notifyPetEvent("save");
  }

  function openEssayModal(essayId) {
    const essay = state.data.essays.find(e => e.id === essayId);
    if (!essay) return;
    state.editingEssayId = essayId;
    els.editEssayTitle.value = essay.title || "";
    els.editEssayDomain.value = inferEssayDomain(essay);
    els.editEssayMood.value = essay.mood || "灵感";
    els.editEssayTags.value = (essay.tags || []).join(", ");
    els.editEssayContent.value = essay.content || "";
    els.essayModal.classList.remove("hidden");
    setTimeout(() => els.editEssayContent.focus(), 50);
  }

  function closeEssayModal() {
    els.essayModal.classList.add("hidden");
    state.editingEssayId = null;
  }

  function handleSaveEssayEdit(e) {
    e.preventDefault();
    const content = els.editEssayContent.value.trim();
    if (!content) {
      showToast("随笔正文不能为空");
      return;
    }
    const idx = state.data.essays.findIndex(item => item.id === state.editingEssayId);
    if (idx !== -1) {
      state.data.essays[idx] = {
        ...state.data.essays[idx],
        domain: els.editEssayDomain.value === "life" ? "life" : "work",
        title: els.editEssayTitle.value.trim(),
        mood: els.editEssayMood.value,
        tags: parseTags(els.editEssayTags.value),
        content,
        updatedAt: new Date().toISOString()
      };
      saveData();
      renderAll();
      closeEssayModal();
      showToast("随笔修订已保存");
    }
  }

  // ==================== 数据导入导出 ====================
  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function exportJson() {
    const dateStr = formatDate(new Date().toISOString());
    const payload = JSON.stringify(state.data, null, 2);
    downloadFile(`kindred-foldartal-archive-${dateStr}.json`, payload, "application/json;charset=utf-8");
    showToast("已导出 JSON 完整档案");
  }

  function exportMarkdown() {
    const dateStr = formatDate(new Date().toISOString());
    const lines = [
      `# KINDRED · 银凇密文知识库典籍`,
      ``,
      `> 导出时间：${formatDate(new Date().toISOString(), true)}`,
      ``,
      `---`,
      ``,
      `## 一、知识密文板（${state.data.cards.length} 枚）`,
      ``
    ];

    state.data.cards.forEach(card => {
      lines.push(`### ${card.title}`);
      lines.push(`- **堆叠分类**：${card.category || "未分类"} | **标签**：${(card.tags || []).map(t => "#" + t).join(" ") || "无"} | **刻录于**：${formatDate(card.updatedAt || card.createdAt)}`);
      if (card.summary) lines.push(`- **摘要**：${card.summary}`);
      lines.push(``);
      lines.push(card.content || "");
      lines.push(``, `---`, ``);
    });

    lines.push(`## 二、冰原随笔（${state.data.essays.length} 条）`, ``);
    state.data.essays.forEach(essay => {
      const heading = essay.title ? `${essay.title}（${formatDate(essay.createdAt, true)}）` : formatDate(essay.createdAt, true);
      lines.push(`### ${heading}`);
      lines.push(`- **类型**：${essay.mood || "手记"} | **标签**：${(essay.tags || []).map(t => "#" + t).join(" ") || "无"}`);
      lines.push(``);
      lines.push(essay.content || "");
      lines.push(``, `---`, ``);
    });

    downloadFile(`kindred-foldartal-archive-${dateStr}.md`, lines.join("\n"), "text/markdown;charset=utf-8");
    showToast("已导出 Markdown 典籍");
  }

  function handleImportJson(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!Array.isArray(parsed.cards) && !Array.isArray(parsed.essays)) {
          throw new Error("无效的档案格式");
        }
        const existingCardIds = new Set(state.data.cards.map(c => c.id));
        const existingEssayIds = new Set(state.data.essays.map(item => item.id));

        let addedCards = 0;
        let addedEssays = 0;

        (parsed.cards || []).forEach(c => {
          if (c && c.title && !existingCardIds.has(c.id)) {
            state.data.cards.push({ ...c, id: c.id || generateId("card") });
            addedCards++;
          }
        });
        (parsed.essays || []).forEach(item => {
          if (item && item.content && !existingEssayIds.has(item.id)) {
            state.data.essays.push({ ...item, id: item.id || generateId("essay") });
            addedEssays++;
          }
        });

        saveData();
        renderAll();
        els.dataModal.classList.add("hidden");
        showToast(`导入成功：新增 ${addedCards} 枚密文、${addedEssays} 条随笔`);
      } catch (err) {
        showToast("导入失败：请确认选择的是有效的 JSON 档案文件");
      } finally {
        e.target.value = "";
      }
    };
    reader.readAsText(file, "utf-8");
  }

  // ==================== 事件绑定 ====================
  function bindEvents() {
    // 双界入口（带密文宣告过场 + 银凇地平线微视差）与顶部界域切换
    els.btnEnterWork.addEventListener("click", () => enterRealm("work", true));
    els.btnEnterLife.addEventListener("click", () => enterRealm("life", true));
    els.declarationOverlay.addEventListener("click", dismissDeclarationOverlay);
    els.realmGate.addEventListener("pointermove", (e) => {
      if (!els.samiHorizon) return;
      const nx = (e.clientX / window.innerWidth - 0.5) * 18;
      const ny = (e.clientY / window.innerHeight - 0.5) * 8;
      els.samiHorizon.style.transform = `translate3d(${(-nx).toFixed(1)}px, ${(-ny).toFixed(1)}px, 0)`;
    });
    els.btnRealmWork.addEventListener("click", () => {
      if (state.domain !== "work") enterRealm("work", false);
    });
    els.btnRealmLife.addEventListener("click", () => {
      if (state.domain !== "life") enterRealm("life", false);
    });
    els.btnBrandHome.addEventListener("click", openRealmGate);
    els.btnBrandHome.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openRealmGate();
      }
    });

    // 顶部切换
    els.tabKnowledge.addEventListener("click", () => switchView("knowledge"));
    els.tabEssays.addEventListener("click", () => switchView("essays"));
    els.btnTheme.addEventListener("click", toggleTheme);

    // 全局搜索 & 清空
    els.globalSearch.addEventListener("input", (e) => {
      state.search = e.target.value;
      renderKnowledge();
      renderEssays();
    });

    if (els.btnClearSearch) {
      els.btnClearSearch.addEventListener("click", () => {
        state.search = "";
        els.globalSearch.value = "";
        renderKnowledge();
        renderEssays();
      });
    }

    // 密文板内部关键字查找
    els.btnToggleCardSearch.addEventListener("click", () => {
      if (cardSearchState.open) closeCardSearch(true);
      else openCardSearch();
    });
    els.btnCloseCardSearch.addEventListener("click", () => closeCardSearch(true));
    els.cardSearchInput.addEventListener("input", (e) => {
      cardSearchState.query = e.target.value;
      applyInCardSearchHighlights(true);
    });
    els.cardSearchInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        jumpCardSearchHit(e.shiftKey ? -1 : 1);
      }
    });
    els.btnCardSearchPrev.addEventListener("click", () => jumpCardSearchHit(-1));
    els.btnCardSearchNext.addEventListener("click", () => jumpCardSearchHit(1));

    // 视图模式切换（堆叠 / 平铺）
    els.btnModeStack.addEventListener("click", () => setViewMode("stack"));
    els.btnModeGrid.addEventListener("click", () => setViewMode("grid"));

    // 分类筛选
    els.categoryPills.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-category]");
      if (!btn) return;
      const cat = btn.dataset.category;
      state.selectedCategory = cat;
      state.expandedCategory = cat === "全部" ? null : cat;
      state.selectedScope = "all";
      renderKnowledge();
    });

    // 堆叠内部：通用知识 / 工程知识 筛选
    if (els.scopeTabs) {
      els.scopeTabs.addEventListener("click", (e) => {
        const btn = e.target.closest("button[data-scope]");
        if (!btn) return;
        state.selectedScope = btn.dataset.scope;
        renderKnowledge();
      });
    }

    els.filterPinned.addEventListener("change", (e) => {
      state.onlyPinned = e.target.checked;
      renderKnowledge();
    });

    els.sortCards.addEventListener("change", (e) => {
      state.sortBy = e.target.value;
      renderKnowledge();
    });

    // 展开/返回堆叠
    const openStackFromEl = (stackEl) => {
      if (!stackEl) return;
      const cat = stackEl.dataset.stackCategory;
      if (!cat) return;
      state.expandedCategory = cat;
      state.selectedCategory = cat;
      state.selectedScope = "all";
      renderKnowledge();
    };

    els.stacksGrid.addEventListener("click", (e) => {
      openStackFromEl(e.target.closest(".stack-deck"));
    });

    els.stacksGrid.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        const stackEl = e.target.closest(".stack-deck");
        if (stackEl) {
          e.preventDefault();
          openStackFromEl(stackEl);
        }
      }
    });

    els.btnBackToStacks.addEventListener("click", () => {
      state.expandedCategory = null;
      state.selectedCategory = "全部";
      state.selectedScope = "all";
      renderKnowledge();
    });

    els.btnNewCardInCat.addEventListener("click", () => {
      const defaultCat = state.domain === "life" ? "生活日常" : "项目复盘";
      const cat = state.expandedCategory || (state.selectedCategory !== "全部" ? state.selectedCategory : defaultCat);
      const scope = state.selectedScope === "project" ? "project" : "general";
      openCardModal(null, false, { category: cat, domain: state.domain, scope });
    });

    els.btnNewCard.addEventListener("click", () => {
      const defaultCat = state.domain === "life" ? "生活日常" : "项目复盘";
      const cat = state.expandedCategory || (state.selectedCategory !== "全部" ? state.selectedCategory : defaultCat);
      openCardModal(null, false, { category: cat, domain: state.domain });
    });
    els.btnEmptyNewCard.addEventListener("click", () => openCardModal(null, false, { domain: state.domain }));

    // 单张卡片点击 & 分组标题快捷新增
    els.cardsGrid.addEventListener("click", (e) => {
      const quickAdd = e.target.closest("button[data-quick-add-scope]");
      if (quickAdd) {
        const defaultCat = state.domain === "life" ? "生活日常" : "项目复盘";
        const cat = state.expandedCategory || (state.selectedCategory !== "全部" ? state.selectedCategory : defaultCat);
        openCardModal(null, false, {
          category: cat,
          domain: state.domain,
          scope: quickAdd.dataset.quickAddScope
        });
        return;
      }
      const cardEl = e.target.closest(".knowledge-card");
      if (!cardEl) return;
      openCardModal(cardEl.dataset.cardId, false);
    });

    els.cardsGrid.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        const cardEl = e.target.closest(".knowledge-card");
        if (cardEl) {
          e.preventDefault();
          openCardModal(cardEl.dataset.cardId, false);
        }
      }
    });

    // 卡片弹窗内部
    els.btnCloseCardModal.addEventListener("click", closeCardModal);
    els.cardModal.addEventListener("click", (e) => {
      if (e.target === els.cardModal) closeCardModal();
    });

    els.btnToggleCardEdit.addEventListener("click", () => {
      if (!state.activeCardId && !state.draftCard) return;
      if (state.isEditingCard && els.cardEditForm) {
        // 从源码切回排版视图前自动同步源码修改
        const card = ensureCardMaterialized();
        if (card) {
          card.title = els.cardInputTitle.value.trim() || card.title || "未命名密文板";
          card.domain = els.cardInputDomain.value === "life" ? "life" : "work";
          card.category = els.cardInputCategory.value.trim() || "未分类";
          card.scope = els.cardInputScope.value === "project" ? "project" : "general";
          card.summary = els.cardInputSummary.value.trim();
          card.tags = parseTags(els.cardInputTags.value);
          card.content = els.cardInputContent.value.trim();
          card.updatedAt = new Date().toISOString();
          saveData();
          renderAll();
        }
      }
      openCardModal(state.activeCardId, !state.isEditingCard);
    });

    // 就地编辑：顶部属性（界域 / 知识属性 / 分类 / 标签）
    els.cardReadMeta.addEventListener("change", (e) => {
      const card = ensureCardMaterialized();
      if (!card) return;
      const id = e.target.id;
      if (id === "inline-meta-domain") {
        card.domain = e.target.value === "life" ? "life" : "work";
      } else if (id === "inline-meta-scope") {
        card.scope = e.target.value === "project" ? "project" : "general";
      } else if (id === "inline-meta-category") {
        card.category = e.target.value.trim() || "未分类";
        const g = getCategoryGroup(card.category);
        els.cardModalPanel?.setAttribute("data-group", g.key);
        els.cardModalModeBadge.textContent = `${g.rune} ${card.category}`;
      } else if (id === "inline-meta-tags") {
        card.tags = parseTags(e.target.value);
      } else {
        return;
      }
      card.updatedAt = new Date().toISOString();
      saveData();
      renderAll();
      showToast("已更新密文属性");
    });

    // 就地编辑：标题 & 摘要
    els.cardReadTitle.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        els.cardReadTitle.blur();
      }
    });
    els.cardReadTitle.addEventListener("blur", () => {
      const nextTitle = els.cardReadTitle.textContent.replace(/\r?\n/g, " ").trim();
      const card = getActiveCard();
      if (!card) return;
      if (!nextTitle && !state.activeCardId) return;
      if (nextTitle !== (card.title || "")) {
        const savedCard = ensureCardMaterialized();
        savedCard.title = nextTitle || "未命名密文板";
        els.cardReadTitle.textContent = savedCard.title;
        savedCard.updatedAt = new Date().toISOString();
        saveData();
        renderAll();
        els.btnCardPin.classList.remove("hidden");
        els.btnCardDelete.classList.remove("hidden");
      }
    });

    els.cardReadSummary.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        els.cardReadSummary.blur();
      }
    });
    els.cardReadSummary.addEventListener("blur", () => {
      const nextSummary = els.cardReadSummary.textContent.replace(/\r?\n/g, " ").trim();
      const card = getActiveCard();
      if (!card || nextSummary === (card.summary || "")) return;
      const savedCard = ensureCardMaterialized();
      savedCard.summary = nextSummary;
      savedCard.updatedAt = new Date().toISOString();
      saveData();
      renderAll();
    });

    // 就地编辑：正文分段点击直接修改（不影响划词批注与图片点击）
    els.cardReadContent.addEventListener("click", (e) => {
      if (drawState.active || state.isEditingCard) return;
      if (e.target.closest("a, button, img.md-image, mark.md-annotation, .md-html-embed, .inline-block-editor")) return;
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed && sel.toString().trim().length > 0) return;

      const blockEl = e.target.closest(".md-block");
      if (!blockEl) return;
      const blockIdx = Number(blockEl.dataset.blockIdx);
      const card = getActiveCard();
      if (!card || Number.isNaN(blockIdx)) return;

      const blocks = splitMarkdownBlocks(card.content);
      if (blockIdx < 0 || blockIdx >= blocks.length) return;

      const ta = document.createElement("textarea");
      ta.className = "inline-block-editor";
      ta.value = blocks[blockIdx];
      blockEl.innerHTML = "";
      blockEl.appendChild(ta);
      autoResizeTextarea(ta);
      bindTextareaImageDropAndPaste(ta);
      ta.focus();

      let closed = false;
      const finishBlockEdit = (saveChanges) => {
        if (closed) return;
        closed = true;
        if (saveChanges) {
          const updatedVal = ta.value.trim();
          const nextBlocks = splitMarkdownBlocks(card.content);
          if (updatedVal) {
            nextBlocks[blockIdx] = updatedVal;
          } else {
            nextBlocks.splice(blockIdx, 1);
          }
          const nextContent = nextBlocks.join("\n\n");
          if (nextContent !== (card.content || "")) {
            const savedCard = ensureCardMaterialized();
            savedCard.content = nextContent;
            savedCard.updatedAt = new Date().toISOString();
            saveData();
            renderAll();
            showToast("已保存本段修改");
          }
        }
        refreshActiveCardAnnotationsView();
      };

      ta.addEventListener("input", () => autoResizeTextarea(ta));
      ta.addEventListener("keydown", (ev) => {
        if ((ev.ctrlKey || ev.metaKey) && ev.key === "Enter") {
          ev.preventDefault();
          finishBlockEdit(true);
        } else if (ev.key === "Escape") {
          ev.preventDefault();
          ev.stopPropagation();
          finishBlockEdit(false);
        }
      });
      ta.addEventListener("blur", () => finishBlockEdit(true));
    });

    // 文末无缝续写区
    if (els.inlineAppendInput) {
      bindTextareaImageDropAndPaste(els.inlineAppendInput);
      els.inlineAppendInput.addEventListener("input", () => {
        autoResizeTextarea(els.inlineAppendInput);
        const hasVal = els.inlineAppendInput.value.trim().length > 0;
        els.btnInlineAppendCommit?.classList.toggle("hidden", !hasVal);
      });
      els.inlineAppendInput.addEventListener("keydown", (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
          e.preventDefault();
          commitInlineAppend(false);
        }
      });
      els.btnInlineAppendCommit?.addEventListener("click", () => commitInlineAppend(false));
      els.inlineImageInput?.addEventListener("change", async (e) => {
        await handleImageFilesForTextarea(e.target.files, els.inlineAppendInput);
        autoResizeTextarea(els.inlineAppendInput);
        els.btnInlineAppendCommit?.classList.toggle("hidden", !els.inlineAppendInput.value.trim());
        e.target.value = "";
      });
      els.inlineHtmlInput?.addEventListener("change", async (e) => {
        await handleHtmlFilesForTextarea(e.target.files, els.inlineAppendInput);
        autoResizeTextarea(els.inlineAppendInput);
        els.btnInlineAppendCommit?.classList.toggle("hidden", !els.inlineAppendInput.value.trim());
        e.target.value = "";
      });
    }

    els.btnCancelCardEdit.addEventListener("click", () => {
      if (state.activeCardId) {
        openCardModal(state.activeCardId, false);
      } else {
        closeCardModal();
      }
    });

    els.cardEditForm.addEventListener("submit", handleSaveCard);

    els.btnCardPin.addEventListener("click", () => {
      if (!state.activeCardId) return;
      const card = state.data.cards.find(c => c.id === state.activeCardId);
      if (!card) return;
      card.pinned = !card.pinned;
      saveData();
      els.btnCardPin.classList.toggle("active-pin", card.pinned);
      renderKnowledge();
      showToast(card.pinned ? "已设为修辞置顶" : "已取消修辞置顶");
    });

    els.btnCardDelete.addEventListener("click", () => {
      if (!state.activeCardId) return;
      const card = state.data.cards.find(c => c.id === state.activeCardId);
      if (!card) return;
      if (confirm(`确定要销毁密文板「${card.title}」吗？此操作无法撤销。`)) {
        state.data.cards = state.data.cards.filter(c => c.id !== state.activeCardId);
        state.data.deletedIds.cards.push(state.activeCardId);
        state.data.deletedIds.cards = state.data.deletedIds.cards.slice(-200);
        saveData();
        renderAll();
        closeCardModal();
        showToast("已销毁该密文板");
      }
    });

    // 随笔区
    els.moodSelector.addEventListener("click", (e) => {
      const chip = e.target.closest(".mood-chip");
      if (!chip) return;
      state.composerMood = chip.dataset.mood;
      els.moodSelector.querySelectorAll(".mood-chip").forEach(el => {
        el.classList.toggle("active", el === chip);
      });
    });

    els.btnPublishEssay.addEventListener("click", handlePublishEssay);
    els.essayContentInput.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        handlePublishEssay();
      }
    });

    els.essayMoodFilters.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-mood]");
      if (!btn) return;
      state.selectedMood = btn.dataset.mood;
      els.essayMoodFilters.querySelectorAll("button").forEach(el => {
        el.classList.toggle("active", el === btn);
      });
      renderEssays();
    });

    els.essaysTimeline.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-action]");
      if (!btn) return;
      const itemEl = btn.closest(".essay-item");
      const essayId = itemEl?.dataset.essayId;
      const essay = state.data.essays.find(item => item.id === essayId);
      if (!essay) return;

      const action = btn.dataset.action;
      if (action === "edit") {
        openEssayModal(essayId);
      } else if (action === "delete") {
        if (confirm("确定要移除这条冰原随笔吗？")) {
          state.data.essays = state.data.essays.filter(item => item.id !== essayId);
          state.data.deletedIds.essays.push(essayId);
          state.data.deletedIds.essays = state.data.deletedIds.essays.slice(-200);
          saveData();
          renderAll();
          showToast("随笔已移除");
        }
      } else if (action === "promote") {
        const essayDomain = inferEssayDomain(essay);
        const defaultCat = essayDomain === "life"
          ? "生活日常"
          : (essay.mood === "复盘" ? "项目复盘" : (essay.mood === "灵感" ? "使用指南" : "技术沉淀"));
        openCardModal(null, false, {
          fromEssayId: essay.id,
          domain: essayDomain,
          title: essay.title || stripMarkdown(essay.content).slice(0, 24),
          category: defaultCat,
          summary: stripMarkdown(essay.content).slice(0, 90),
          tags: (essay.tags || []).join(", "),
          content: essay.content
        });
      }
    });

    // 随笔编辑弹窗
    els.btnCloseEssayModal.addEventListener("click", closeEssayModal);
    els.btnCancelEssayEdit.addEventListener("click", closeEssayModal);
    els.essayModal.addEventListener("click", (e) => {
      if (e.target === els.essayModal) closeEssayModal();
    });
    els.essayEditForm.addEventListener("submit", handleSaveEssayEdit);

    // 解锁屏与 GitHub 云端同步事件
    els.authForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const cfg = {
        owner: els.ghOwner.value.trim(),
        repo: els.ghRepo.value.trim(),
        branch: els.ghBranch.value.trim() || "main",
        path: (els.ghPath.value.trim() || "kindred-data.json").replace(/^\/+/, ""),
        token: els.ghToken.value.trim()
      };
      if (!cfg.owner || !cfg.repo || !cfg.token) {
        showAuthStatus("请完整填写 GitHub 用户名、私有仓库名与 Token", true);
        return;
      }

      els.btnAuthSubmit.disabled = true;
      showAuthStatus("正在验证密钥并拉取云端密文...");
      try {
        await pullFromGitHub(cfg, { silent: true });
        saveGhConfig(cfg);
        updateSyncUi("synced");
        showAuthStatus("");
        unlockApp();
        showToast("验证通过，已连接 GitHub 云端同步");
      } catch (err) {
        showAuthStatus(err.message || "验证失败，请核对配置与网络", true);
      } finally {
        els.btnAuthSubmit.disabled = false;
      }
    });

    els.btnLocalOnly.addEventListener("click", () => {
      showAuthStatus("");
      unlockApp();
      updateSyncUi("local");
      showToast("已进入本机离线模式");
    });

    els.btnSyncStatus.addEventListener("click", () => {
      if (!state.ghConfig) {
        openAuthGate(false);
        return;
      }
      if (state.syncState === "error") {
        pushToGitHub(true);
      } else {
        pullFromGitHub(state.ghConfig, { silent: false }).catch(() => {});
      }
    });

    els.btnPullNow.addEventListener("click", () => {
      if (state.ghConfig) pullFromGitHub(state.ghConfig, { silent: false }).catch(() => {});
    });

    els.btnPushNow.addEventListener("click", () => {
      if (state.ghConfig) pushToGitHub(true);
    });

    els.btnOpenSyncConfig.addEventListener("click", () => {
      els.dataModal.classList.add("hidden");
      openAuthGate(true);
    });

    els.btnLockLogout.addEventListener("click", () => {
      if (confirm("确定要锁定并清除本机保存的 GitHub Token 与本地缓存吗？云端数据不受影响。")) {
        saveGhConfig(null);
        setRemoteSha(null);
        localStorage.removeItem(STORAGE_KEY);
        state.data = cloneDefaultData();
        state.lastSyncedAt = null;
        els.dataModal.classList.add("hidden");
        els.ghToken.value = "";
        updateSyncUi("local");
        openAuthGate(false);
        showToast("已锁定并清除本机密钥");
      }
    });

    // 数据管理弹窗
    els.btnDataModal.addEventListener("click", () => {
      updateSyncUi(state.syncState);
      els.dataModal.classList.remove("hidden");
    });
    els.btnCloseDataModal.addEventListener("click", () => els.dataModal.classList.add("hidden"));
    els.dataModal.addEventListener("click", (e) => {
      if (e.target === els.dataModal) els.dataModal.classList.add("hidden");
    });
    els.btnExportJson.addEventListener("click", exportJson);
    els.btnExportMd.addEventListener("click", exportMarkdown);
    els.inputImportJson.addEventListener("change", handleImportJson);
    els.btnResetDemo.addEventListener("click", () => {
      if (confirm("确定要重置为萨米示例密文吗？这会覆盖当前浏览器中的内容。")) {
        state.data = cloneDefaultData();
        state.expandedCategory = null;
        state.selectedCategory = "全部";
        saveData();
        renderAll();
        els.dataModal.classList.add("hidden");
        showToast("已恢复萨米示例密文");
      }
    });

    // 图片 & HTML 上传（按钮 + 粘贴 + 拖拽）与放大预览
    els.cardImageInput.addEventListener("change", async (e) => {
      await handleImageFilesForTextarea(e.target.files, els.cardInputContent);
      e.target.value = "";
    });
    els.cardHtmlInput.addEventListener("change", async (e) => {
      await handleHtmlFilesForTextarea(e.target.files, els.cardInputContent);
      e.target.value = "";
    });
    els.essayImageInput.addEventListener("change", async (e) => {
      await handleImageFilesForTextarea(e.target.files, els.essayContentInput);
      e.target.value = "";
    });
    bindTextareaImageDropAndPaste(els.cardInputContent);
    bindTextareaImageDropAndPaste(els.essayContentInput);
    bindTextareaImageDropAndPaste(els.editEssayContent);

    document.addEventListener("click", async (e) => {
      const img = e.target.closest("img.md-image");
      if (img && !img.classList.contains("md-image-loading") && img.src) {
        els.lightboxImg.src = img.src;
        els.lightboxImg.alt = img.alt || "图片预览";
        els.imageLightbox.classList.remove("hidden");
        return;
      }

      const htmlBtn = e.target.closest("button[data-html-action]");
      if (htmlBtn) {
        const embedEl = htmlBtn.closest(".md-html-embed");
        const src = embedEl?.getAttribute("data-html-src");
        const title = embedEl?.getAttribute("data-html-title") || "嵌入页面.html";
        if (!src) return;
        try {
          const entry = await loadHtmlEmbedSource(src);
          if (htmlBtn.dataset.htmlAction === "fullscreen") {
            openHtmlPreviewModal(title, entry);
          } else if (htmlBtn.dataset.htmlAction === "newtab") {
            window.open(entry.blobUrl, "_blank", "noopener,noreferrer");
          }
        } catch (err) {
          showToast(err.message || "无法打开嵌入的 HTML 页面");
        }
      }
    });

    els.imageLightbox.addEventListener("click", () => {
      els.imageLightbox.classList.add("hidden");
      els.lightboxImg.src = "";
    });

    els.btnCloseHtmlPreview.addEventListener("click", closeHtmlPreviewModal);
    els.htmlPreviewModal.addEventListener("click", (e) => {
      if (e.target === els.htmlPreviewModal) closeHtmlPreviewModal();
    });
    els.btnHtmlPreviewNewtab.addEventListener("click", () => {
      if (activeHtmlPreview?.blobUrl) {
        window.open(activeHtmlPreview.blobUrl, "_blank", "noopener,noreferrer");
      }
    });

    // 划词批注与悬停查看事件
    const checkSelectionForAnnotation = () => {
      if (els.cardModal.classList.contains("hidden") || state.isEditingCard) {
        hideSelectionBtn();
        return;
      }
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
        hideSelectionBtn();
        return;
      }
      const range = sel.getRangeAt(0);
      if (!els.cardReadContent.contains(range.commonAncestorContainer)) {
        hideSelectionBtn();
        return;
      }
      const quote = sel.toString().trim();
      if (!quote || quote.length > 300) {
        hideSelectionBtn();
        return;
      }
      const rect = range.getBoundingClientRect();
      if (!rect || (rect.width === 0 && rect.height === 0)) {
        hideSelectionBtn();
        return;
      }
      pendingAnnotation = { mode: "create", quote, rect };
      positionFloatingEl(els.selectionAnnotBtn, rect, true);
    };

    els.cardReadView.addEventListener("mouseup", () => setTimeout(checkSelectionForAnnotation, 10));
    els.cardReadView.addEventListener("keyup", () => setTimeout(checkSelectionForAnnotation, 10));
    els.cardReadView.addEventListener("scroll", () => {
      hideSelectionBtn();
      hideAnnotationTooltip();
    });

    els.selectionAnnotBtn.addEventListener("mousedown", (e) => {
      e.preventDefault(); // 防止点击按钮时清空文本选区
    });
    els.selectionAnnotBtn.addEventListener("click", () => {
      if (!pendingAnnotation) return;
      openAnnotationEditorPopover(pendingAnnotation);
    });

    els.btnCancelAnnotation.addEventListener("click", hideAnnotationEditor);
    els.btnSaveAnnotation.addEventListener("click", handleSaveAnnotation);
    els.annotationEditorInput.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        handleSaveAnnotation();
      }
    });

    // 悬停高亮批注显示提示卡
    els.cardReadContent.addEventListener("mouseover", (e) => {
      const mark = e.target.closest("mark.md-annotation");
      if (mark && els.annotationEditor.classList.contains("hidden")) {
        showAnnotationTooltipForMark(mark);
      }
    });
    els.cardReadContent.addEventListener("mouseout", (e) => {
      const mark = e.target.closest("mark.md-annotation");
      if (mark) {
        scheduleHideAnnotationTooltip();
      }
    });
    els.cardReadContent.addEventListener("click", (e) => {
      const mark = e.target.closest("mark.md-annotation");
      if (mark) {
        e.stopPropagation();
        showAnnotationTooltipForMark(mark);
      }
    });

    els.annotationTooltip.addEventListener("mouseenter", () => clearTimeout(tooltipHideTimer));
    els.annotationTooltip.addEventListener("mouseleave", scheduleHideAnnotationTooltip);

    els.btnEditAnnotation.addEventListener("click", () => {
      const card = getActiveCard();
      const ann = card?.annotations?.find(a => a.id === activeTooltipAnnId);
      if (!ann) return;
      const rect = els.annotationTooltip.getBoundingClientRect();
      openAnnotationEditorPopover({
        mode: "edit",
        annId: ann.id,
        quote: ann.quote,
        initialNote: ann.note,
        rect
      });
    });

    els.btnDeleteAnnotation.addEventListener("click", () => {
      const card = getActiveCard();
      if (!card || !Array.isArray(card.annotations) || !activeTooltipAnnId) return;
      const ann = card.annotations.find(a => a.id === activeTooltipAnnId);
      if (!ann) return;

      // 统计当前卡片内该条批注仍高亮展示的出现次数（不同节点可能共用 occIdx，用 Set 去重）
      const activeOccs = new Set(
        Array.from(els.cardReadContent.querySelectorAll(`mark.md-annotation[data-ann-id="${CSS.escape(ann.id)}"]`))
          .map(el => el.dataset.occIdx)
      );

      if (activeOccs.size > 1 && activeTooltipOccIdx !== null && !Number.isNaN(activeTooltipOccIdx)) {
        if (!Array.isArray(ann.excludedOccurrences)) ann.excludedOccurrences = [];
        if (!ann.excludedOccurrences.includes(activeTooltipOccIdx)) {
          ann.excludedOccurrences.push(activeTooltipOccIdx);
        }
        showToast("已仅删除当前字段的批注");
      } else {
        card.annotations = card.annotations.filter(a => a.id !== activeTooltipAnnId);
        showToast("已删除该条批注");
      }

      card.updatedAt = new Date().toISOString();
      saveData();
      hideAnnotationTooltip();
      refreshActiveCardAnnotationsView();
    });

    document.addEventListener("mousedown", (e) => {
      if (!els.selectionAnnotBtn.contains(e.target) && !els.cardReadContent.contains(e.target)) {
        hideSelectionBtn();
      }
      if (!els.annotationEditor.classList.contains("hidden") &&
          !els.annotationEditor.contains(e.target) &&
          !els.selectionAnnotBtn.contains(e.target)) {
        hideAnnotationEditor();
      }
    });

    // 全局快捷键
    document.addEventListener("keydown", (e) => {
      const tag = document.activeElement?.tagName;
      const inInput = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") {
        if (!els.cardModal.classList.contains("hidden") && !state.isEditingCard) {
          e.preventDefault();
          openCardSearch();
          return;
        }
      }

      if (e.key === "/" && !inInput) {
        e.preventDefault();
        if (!els.cardModal.classList.contains("hidden") && !state.isEditingCard) {
          openCardSearch();
        } else {
          els.globalSearch.focus();
        }
      } else if (e.key === "Escape") {
        if (cardSearchState.open) {
          closeCardSearch(true);
          return;
        }
        if (drawState.active) {
          setDrawMode(false);
          return;
        }
        if (!els.annotationEditor.classList.contains("hidden")) {
          hideAnnotationEditor();
          return;
        }
        if (!els.htmlPreviewModal.classList.contains("hidden")) {
          closeHtmlPreviewModal();
          return;
        }
        if (!els.imageLightbox.classList.contains("hidden")) {
          els.imageLightbox.classList.add("hidden");
          els.lightboxImg.src = "";
          return;
        }
        if (!els.cardModal.classList.contains("hidden")) closeCardModal();
        if (!els.essayModal.classList.contains("hidden")) closeEssayModal();
        if (!els.dataModal.classList.contains("hidden")) els.dataModal.classList.add("hidden");
      }
    });
  }

  // ==================== 提丰小桌宠 (Spine 3.8) ====================
  const PET_SKINS = {
    default: {
      label: "原皮",
      skel: "assets/spine/typhon/default/build_char_2012_typhon.skel",
      atlas: "assets/spine/typhon/default/build_char_2012_typhon.atlas"
    },
    wild: {
      label: "北地引路人",
      skel: "assets/spine/typhon/wild/typhon_wild_9.skel",
      atlas: "assets/spine/typhon/wild/typhon_wild_9.atlas"
    },
    summer: {
      label: "温煦",
      skel: "assets/spine/typhon/summer/typhon_summer_17.skel",
      atlas: "assets/spine/typhon/summer/typhon_summer_17.atlas"
    }
  };

  const PET_LINES = {
    tap: [
      "前面的雪地很深，踩着我的脚印走。",
      "弓弦还紧着呢……别突然戳我。",
      "萨米的冬天很长，先把眼前的事记下来吧。",
      "有需要标记的猎物，或者密文，都可以交给我。",
      "别走神，风向好像变了。"
    ],
    work: [
      "进入探索状态了？我会在旁边守着的。",
      "稳住呼吸，一点点理清思路。"
    ],
    life: [
      "离开冰原的时候，就稍微歇口气吧。",
      "炉火还暖着，不用一直绷紧弓弦。"
    ],
    save: [
      "这枚密文已经刻录妥当了。",
      "记下来就不会在风雪里迷路了。"
    ],
    clearSnow: [
      "积雪扫干净了，继续看吧。",
      "视野清楚多了。"
    ],
    sleep: [
      "Zzz……火堆别熄了……"
    ]
  };

  const petState = {
    cfg: loadPetCfg(),
    gl: null,
    shader: null,
    batcher: null,
    renderer: null,
    assetManager: null,
    mvp: null,
    skeleton: null,
    animState: null,
    availableAnims: new Set(),
    currentAnim: "",
    loadingSkin: null,
    loadedSkin: null,
    rafId: null,
    lastTs: 0,
    x: 0,
    y: 0,
    facing: 1,
    vx: 0,
    aiPhase: "relax", // 'relax' | 'move' | 'sit' | 'sleep'
    aiTimer: 4,
    lastInputAt: Date.now(),
    dragging: null,
    bubbleTimer: null,
    customCornerPos: null
  };

  function loadPetCfg() {
    try {
      const saved = JSON.parse(localStorage.getItem(PET_CFG_KEY) || "null");
      const rawSize = Number(saved?.size);
      const size = Number.isFinite(rawSize) ? Math.min(360, Math.max(120, rawSize)) : 190;
      return {
        enabled: saved?.enabled !== false,
        mode: saved?.mode === "quiet" ? "quiet" : "patrol",
        skin: PET_SKINS[saved?.skin] ? saved.skin : "default",
        size
      };
    } catch {
      return { enabled: true, mode: "patrol", skin: "default", size: 190 };
    }
  }

  function savePetCfg() {
    localStorage.setItem(PET_CFG_KEY, JSON.stringify(petState.cfg));
  }

  function showPetBubble(text, duration = 3200) {
    if (!els.petBubble || !petState.cfg.enabled) return;
    clearTimeout(petState.bubbleTimer);
    els.petBubble.textContent = text;
    els.petBubble.classList.remove("hidden");
    petState.bubbleTimer = setTimeout(() => {
      els.petBubble?.classList.add("hidden");
    }, duration);
  }

  function pickPetLine(category) {
    const pool = PET_LINES[category] || PET_LINES.tap;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function setPetAnim(name, loop = true, force = false) {
    if (!petState.animState || !petState.availableAnims.size) return;
    const target = petState.availableAnims.has(name) ? name : (petState.availableAnims.has("Relax") ? "Relax" : Array.from(petState.availableAnims)[0]);
    if (!target) return;
    if (!force && petState.currentAnim === target) return;
    if (petState.skeleton) petState.skeleton.setSlotsToSetupPose();
    petState.currentAnim = target;
    petState.animState.setAnimation(0, target, loop);
  }

  function playPetOneShot(name, fallback = "Relax") {
    if (!petState.animState || !petState.availableAnims.has(name)) return;
    // 触发摸头或反馈动作时立刻停下脚步，防止一边做动作一边平移
    petState.vx = 0;
    petState.aiPhase = "interact";
    petState.aiTimer = 2.6;
    if (petState.skeleton) petState.skeleton.setSlotsToSetupPose();
    petState.currentAnim = name;
    petState.animState.setAnimation(0, name, false);
    petState.animState.addAnimation(0, petState.availableAnims.has(fallback) ? fallback : "Relax", true, 0);
    setTimeout(() => {
      if (petState.currentAnim === name) {
        if (petState.skeleton) petState.skeleton.setSlotsToSetupPose();
        petState.currentAnim = fallback;
        if (petState.aiPhase === "interact") {
          petState.aiPhase = fallback === "Sit" ? "sit" : "relax";
        }
      }
    }, 2000);
  }

  function notifyPetEvent(type) {
    if (!petState.cfg.enabled || !petState.skeleton) return;
    petState.lastInputAt = Date.now();

    if (type === "modalChange") {
      snapPetToAnchor();
      return;
    }
    if (type === "save" || type === "sync") {
      playPetOneShot("Interact", petState.cfg.mode === "quiet" ? "Sit" : "Relax");
      showPetBubble(pickPetLine("save"), 2600);
      return;
    }
    if (type === "clearSnow") {
      const anim = petState.availableAnims.has("Special") ? "Special" : "Interact";
      playPetOneShot(anim, "Relax");
      showPetBubble(pickPetLine("clearSnow"), 2500);
      return;
    }
    if (type === "work") {
      petState.aiPhase = "relax";
      petState.aiTimer = 5;
      setPetAnim("Relax", true, true);
      showPetBubble(pickPetLine("work"), 2800);
      return;
    }
    if (type === "life") {
      petState.aiPhase = "sit";
      petState.aiTimer = 8;
      setPetAnim("Sit", true, true);
      showPetBubble(pickPetLine("life"), 2800);
    }
  }

  function getPetBoundsRange() {
    const size = petState.cfg.size || 190;
    return {
      minX: 14,
      maxX: Math.max(14, window.innerWidth - size - 16),
      anchorY: window.innerHeight - size - 10
    };
  }

  function applyPetSize() {
    const size = petState.cfg.size || 190;
    if (els.petContainer) {
      els.petContainer.style.width = `${size}px`;
      els.petContainer.style.height = `${size}px`;
    }
    if (els.petCanvas) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      els.petCanvas.width = Math.round(size * dpr);
      els.petCanvas.height = Math.round(size * dpr);
    }
  }

  function snapPetToAnchor() {
    if (!els.petContainer) return;
    const size = petState.cfg.size || 190;
    const b = getPetBoundsRange();
    if (petState.customCornerPos) {
      petState.x = Math.min(b.maxX, Math.max(b.minX, petState.customCornerPos.x));
      petState.y = Math.min(window.innerHeight - size, Math.max(48, petState.customCornerPos.y));
    } else {
      petState.x = b.maxX;
      petState.y = b.anchorY;
    }
    applyPetDomPos();
  }

  function applyPetDomPos() {
    if (!els.petContainer) return;
    els.petContainer.style.left = `${Math.round(petState.x)}px`;
    els.petContainer.style.top = `${Math.round(petState.y)}px`;
  }

  function initPetGl() {
    if (petState.gl) return true;
    const canvas = els.petCanvas;
    if (!canvas || !window.spine || !window.spine.webgl) return false;
    const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: false }) ||
               canvas.getContext("experimental-webgl", { alpha: true, premultipliedAlpha: false });
    if (!gl) return false;

    petState.gl = gl;
    petState.shader = spine.webgl.Shader.newTwoColoredTextured(gl);
    petState.batcher = new spine.webgl.PolygonBatcher(gl);
    petState.renderer = new spine.webgl.SkeletonRenderer(gl);
    petState.renderer.premultipliedAlpha = false;
    petState.assetManager = new spine.webgl.AssetManager(gl);
    petState.mvp = new spine.webgl.Matrix4();
    return true;
  }

  function loadPetSkin(skinKey) {
    if (!initPetGl()) return;
    const skin = PET_SKINS[skinKey] || PET_SKINS.default;
    petState.loadingSkin = skinKey;
    const am = petState.assetManager;
    am.loadBinary(skin.skel);
    am.loadTextureAtlas(skin.atlas);

    const waitAsset = () => {
      if (!petState.cfg.enabled || petState.loadingSkin !== skinKey) return;
      if (am.hasErrors && am.hasErrors()) {
        console.warn("Spine load error:", am.getErrors());
        showToast("提丰模型加载失败（本地 file:// 协议可能受限，部署到 GitHub Pages 后可正常显示）");
        return;
      }
      if (!am.isLoadingComplete()) {
        requestAnimationFrame(waitAsset);
        return;
      }

      const atlas = am.get(skin.atlas);
      const skelBinData = am.get(skin.skel);
      if (!atlas || !skelBinData) return;

      const atlasLoader = new spine.AtlasAttachmentLoader(atlas);
      const skelBin = new spine.SkeletonBinary(atlasLoader);
      const skelData = skelBin.readSkeletonData(skelBinData);

      const skeleton = new spine.Skeleton(skelData);
      const stateData = new spine.AnimationStateData(skelData);
      stateData.defaultMix = 0.25;
      const animState = new spine.AnimationState(stateData);

      const anims = new Set(skelData.animations.map(a => a.name));
      petState.availableAnims = anims;
      petState.skeleton = skeleton;
      petState.animState = animState;
      petState.loadedSkin = skinKey;
      petState.currentAnim = "";

      // 以标准待机动作 (Relax) 为统一基准比例，保证三套皮肤视觉大小完全一致且饱满，同时预留转身/尾巴/坐姿余量
      const offset = new spine.Vector2();
      const size = new spine.Vector2();
      skeleton.scaleX = 1;
      skeleton.setToSetupPose();
      const refAnim = anims.has("Relax") ? "Relax" : (skelData.animations[0]?.name || "Default");
      animState.setAnimation(0, refAnim, false);
      animState.update(0.1);
      animState.apply(skeleton);
      skeleton.updateWorldTransform();
      skeleton.getBounds(offset, size, []);

      const refW = size.x > 40 && size.x < 600 ? size.x : 240;
      const refH = size.y > 40 && size.y < 600 ? size.y : 280;
      const halfExtentX = Math.max(Math.abs(offset.x), Math.abs(offset.x + refW), refW * 0.55);
      const span = Math.max(refH * 1.32, halfExtentX * 2.12);
      const bottomY = offset.y - span * 0.09;
      petState.mvp.ortho2d(-span / 2, bottomY, span, span);

      skeleton.setToSetupPose();
      const initAnim = petState.cfg.mode === "quiet" && anims.has("Sit") ? "Sit" : (anims.has("Relax") ? "Relax" : "Default");
      setPetAnim(initAnim, true, true);
      animState.update(0.05);
      animState.apply(skeleton);
      skeleton.updateWorldTransform();

      startPetLoop();
    };

    requestAnimationFrame(waitAsset);
  }

  function startPetLoop() {
    if (petState.rafId) return;
    petState.lastTs = performance.now();

    const tick = (ts) => {
      if (!petState.cfg.enabled || !petState.skeleton || !petState.gl) {
        petState.rafId = null;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.004, (ts - petState.lastTs) / 1000));
      petState.lastTs = ts;

      // 1. 行为 AI（巡逻走动 / 安静蹲守）
      if (!petState.dragging) {
        const b = getPetBoundsRange();
        const idleMs = Date.now() - petState.lastInputAt;
        const hour = new Date().getHours();
        const isLateNight = hour >= 23 || hour < 6;

        if (petState.cfg.mode === "quiet") {
          petState.vx = 0;
          if ((idleMs > 45000 || (isLateNight && idleMs > 12000)) && petState.availableAnims.has("Sleep")) {
            if (petState.aiPhase !== "sleep" && petState.aiPhase !== "interact") {
              petState.aiPhase = "sleep";
              setPetAnim("Sleep", true);
            }
          } else if (petState.aiPhase === "move" || petState.aiPhase === "sleep") {
            petState.aiPhase = "sit";
            setPetAnim("Sit", true);
          }
        } else {
          // 巡逻模式：散步、站立、偶发坐下/打盹（interact 期间保持静止）
          petState.aiTimer -= dt;
          if (petState.aiPhase === "interact") {
            petState.vx = 0;
          } else if (idleMs > 60000 && petState.availableAnims.has("Sleep")) {
            if (petState.aiPhase !== "sleep") {
              petState.aiPhase = "sleep";
              petState.vx = 0;
              setPetAnim("Sleep", true);
            }
          } else if (petState.aiTimer <= 0) {
            const r = Math.random();
            if (r < 0.52 && b.maxX - b.minX > 40) {
              petState.aiPhase = "move";
              petState.aiTimer = 3.2 + Math.random() * 4.5;
              const dir = petState.x <= b.minX + 18 ? 1 : (petState.x >= b.maxX - 18 ? -1 : (Math.random() < 0.5 ? -1 : 1));
              petState.facing = dir;
              petState.vx = dir * 36;
              setPetAnim("Move", true);
            } else if (r < 0.8) {
              petState.aiPhase = "relax";
              petState.aiTimer = 4 + Math.random() * 5;
              petState.vx = 0;
              setPetAnim("Relax", true);
            } else {
              petState.aiPhase = "sit";
              petState.aiTimer = 5 + Math.random() * 6;
              petState.vx = 0;
              setPetAnim("Sit", true);
            }
          }

          if (petState.aiPhase === "move") {
            petState.x += petState.vx * dt;
            if (petState.x <= b.minX) {
              petState.x = b.minX;
              petState.facing = 1;
              petState.vx = 36;
            } else if (petState.x >= b.maxX) {
              petState.x = b.maxX;
              petState.facing = -1;
              petState.vx = -36;
            }
          }
        }
        applyPetDomPos();
      }

      // 2. Spine WebGL 渲染（保持 scaleX=1 避免负缩放触发背面剔除导致半边头发/腿部消失，改用画布镜像转身）
      const gl = petState.gl;
      const canvas = els.petCanvas;
      canvas.style.transform = petState.facing < 0 ? "scaleX(-1)" : "";
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

      petState.skeleton.scaleX = 1;
      petState.animState.update(dt);
      petState.animState.apply(petState.skeleton);
      petState.skeleton.updateWorldTransform();

      petState.shader.bind();
      petState.shader.setUniformi(spine.webgl.Shader.SAMPLER, 0);
      petState.shader.setUniform4x4f(spine.webgl.Shader.MVP_MATRIX, petState.mvp.values);
      petState.batcher.begin(petState.shader);
      petState.renderer.draw(petState.batcher, petState.skeleton);
      petState.batcher.end();
      petState.shader.unbind();

      petState.rafId = requestAnimationFrame(tick);
    };

    petState.rafId = requestAnimationFrame(tick);
  }

  function syncPetUi() {
    if (els.btnPetToggle) {
      els.btnPetToggle.classList.toggle("active-snow", petState.cfg.enabled);
    }
    if (els.petEnabledChk) {
      els.petEnabledChk.checked = petState.cfg.enabled;
    }
    if (els.petContainer) {
      els.petContainer.classList.toggle("hidden", !petState.cfg.enabled);
    }
    els.petModeOptions?.querySelectorAll("button[data-pet-mode]").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.petMode === petState.cfg.mode);
    });
    els.petSkinOptions?.querySelectorAll("button[data-pet-skin]").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.petSkin === petState.cfg.skin);
    });
    if (els.petSizeRange) {
      els.petSizeRange.value = String(petState.cfg.size || 190);
    }
    if (els.petSizeVal) {
      els.petSizeVal.textContent = `${petState.cfg.size || 190}px`;
    }
    applyPetSize();
  }

  function initTyphonPet() {
    syncPetUi();

    const bumpIdle = () => {
      const wasSleeping = petState.aiPhase === "sleep";
      petState.lastInputAt = Date.now();
      if (wasSleeping && petState.cfg.enabled) {
        petState.aiPhase = petState.cfg.mode === "quiet" ? "sit" : "relax";
        setPetAnim(petState.aiPhase === "sit" ? "Sit" : "Relax", true);
      }
    };
    window.addEventListener("keydown", bumpIdle, { passive: true });
    window.addEventListener("pointerdown", bumpIdle, { passive: true });
    window.addEventListener("resize", () => {
      if (petState.cfg.enabled) snapPetToAnchor();
      if (!state.isEditingCard && !els.cardModal.classList.contains("hidden")) {
        renderCardDrawings(getActiveCard());
      }
    });

    if (els.btnPetToggle && els.petPopover) {
      els.btnPetToggle.addEventListener("click", (e) => {
        e.stopPropagation();
        els.petPopover.classList.toggle("hidden");
      });
    }
    if (els.btnPetGear && els.petPopover) {
      els.btnPetGear.addEventListener("click", (e) => {
        e.stopPropagation();
        els.petPopover.classList.toggle("hidden");
      });
    }

    document.addEventListener("mousedown", (e) => {
      if (els.petPopover && !els.petPopover.classList.contains("hidden") &&
          !els.petPopover.contains(e.target) &&
          !els.btnPetToggle?.contains(e.target) &&
          !els.btnPetGear?.contains(e.target)) {
        els.petPopover.classList.add("hidden");
      }
    });

    els.petEnabledChk?.addEventListener("change", (e) => {
      petState.cfg.enabled = e.target.checked;
      savePetCfg();
      syncPetUi();
      if (petState.cfg.enabled) {
        snapPetToAnchor();
        if (petState.loadedSkin !== petState.cfg.skin) {
          loadPetSkin(petState.cfg.skin);
        } else {
          startPetLoop();
        }
        showToast("提丰已上线");
      } else {
        if (petState.rafId) {
          cancelAnimationFrame(petState.rafId);
          petState.rafId = null;
        }
        showToast("已收起提丰");
      }
    });

    els.petModeOptions?.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-pet-mode]");
      if (!btn) return;
      petState.cfg.mode = btn.dataset.petMode;
      savePetCfg();
      syncPetUi();
      petState.aiPhase = petState.cfg.mode === "quiet" ? "sit" : "relax";
      petState.vx = 0;
      setPetAnim(petState.cfg.mode === "quiet" ? "Sit" : "Relax", true, true);
      showToast(petState.cfg.mode === "quiet" ? "提丰：安静蹲守模式" : "提丰：自由巡逻模式");
    });

    els.petSkinOptions?.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-pet-skin]");
      if (!btn) return;
      const skin = btn.dataset.petSkin;
      petState.cfg.skin = skin;
      savePetCfg();
      syncPetUi();
      if (petState.cfg.enabled) loadPetSkin(skin);
      showToast(`已换装：${PET_SKINS[skin]?.label || skin}`);
    });

    els.petSizeRange?.addEventListener("input", (e) => {
      petState.cfg.size = Number(e.target.value) || 190;
      savePetCfg();
      syncPetUi();
      snapPetToAnchor();
    });

    // 提丰鼠标点击摸头 & 拖拽交互
    if (els.petCanvas) {
      els.petCanvas.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        els.petPopover?.classList.toggle("hidden");
      });

      els.petCanvas.addEventListener("pointerdown", (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        els.petCanvas.setPointerCapture(e.pointerId);
        petState.dragging = {
          startX: e.clientX,
          startY: e.clientY,
          origX: petState.x,
          origY: petState.y,
          moved: false
        };
      });

      els.petCanvas.addEventListener("pointermove", (e) => {
        if (!petState.dragging) return;
        const dx = e.clientX - petState.dragging.startX;
        const dy = e.clientY - petState.dragging.startY;
        if (Math.hypot(dx, dy) > 5) petState.dragging.moved = true;
        if (petState.dragging.moved) {
          const size = petState.cfg.size || 150;
          petState.x = Math.min(window.innerWidth - size, Math.max(0, petState.dragging.origX + dx));
          petState.y = Math.min(window.innerHeight - size + 10, Math.max(40, petState.dragging.origY + dy));
          if (Math.abs(dx) > 2) petState.facing = dx > 0 ? 1 : -1;
          applyPetDomPos();
        }
      });

      const endDrag = () => {
        if (!petState.dragging) return;
        const wasMoved = petState.dragging.moved;
        petState.dragging = null;
        if (wasMoved) {
          petState.customCornerPos = { x: petState.x, y: petState.y };
        } else {
          // 单击摸头互动
          const anim = (petState.availableAnims.has("Special") && Math.random() < 0.35) ? "Special" : "Interact";
          playPetOneShot(anim, petState.cfg.mode === "quiet" ? "Sit" : "Relax");
          showPetBubble(pickPetLine("tap"), 3400);
        }
      };

      els.petCanvas.addEventListener("pointerup", endDrag);
      els.petCanvas.addEventListener("pointercancel", endDrag);
    }

    if (petState.cfg.enabled) {
      snapPetToAnchor();
      loadPetSkin(petState.cfg.skin);
    }
  }

  // ==================== 启动 ====================
  initTheme();
  initPaperStyle();
  initTextSnowToggle();
  initSnowCanvas();
  initTyphonPet();
  initCardModalResize();
  initCardDrawingEvents();
  bindEvents();
  renderAll();
  bootstrapAuth();
  window.addEventListener("load", () => {
    if (window.katex) {
      renderEssays();
      refreshActiveCardAnnotationsView();
    }
  });
})();
