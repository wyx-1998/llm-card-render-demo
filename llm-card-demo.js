const exampleInputs = [
  {
    label: "相关方入场",
    value: "相关方入场审批结论：外委检修单位共 12 人申请进入 2 号机组检修区域，其中 2 人未完成三级安全教育，1 人特种作业证即将到期。建议本批次仅放行资质齐全人员，其余人员补齐培训和证件复核后再入场。",
  },
  {
    label: "人员资质",
    value: "人员资质核查结果：高处作业人员 8 名，证件齐全 6 名，2 名证书已过期；焊工作业人员 5 名，1 名未提交年度体检报告。建议立即暂停证件异常人员作业权限，并通知承包商当天补齐材料。",
  },
  {
    label: "隐患识别",
    value: "现场隐患识别：脱硫区域脚手架未挂验收牌，临时用电箱门未关闭，作业面有油污积液且警戒线设置不完整。建议先完成脚手架验收挂牌、临电整改和地面清理，再恢复该区域交叉作业。",
  },
  {
    label: "违章分析",
    value: "违章分析结论：本周共发现违章 7 起，其中 3 起为未按规定佩戴安全带，2 起为动火票与现场措施不一致，2 起为监护人离岗。判断主要问题集中在班前交底不到位和现场监护责任弱化，建议针对高风险作业开展专项复盘。",
  },
];

document.addEventListener("DOMContentLoaded", () => {
  const elements = {
    creationTab: document.getElementById("creationTab"),
    validationTab: document.getElementById("validationTab"),
    modeCaption: document.getElementById("modeCaption"),
    creationView: document.getElementById("creationView"),
    validationView: document.getElementById("validationView"),
    configStatus: document.getElementById("configStatus"),
    metaList: document.getElementById("metaList"),
    editorTypeList: document.getElementById("editorTypeList"),
    exportButton: document.getElementById("exportButton"),
    addFieldButton: document.getElementById("addFieldButton"),
    typeMetaEditor: document.getElementById("typeMetaEditor"),
    templateListPanel: document.getElementById("templateListPanel"),
    sharedPromptEditor: document.getElementById("sharedPromptEditor"),
    typePromptEditor: document.getElementById("typePromptEditor"),
    templatePromptEditor: document.getElementById("templatePromptEditor"),
    schemaEditor: document.getElementById("schemaEditor"),
    renderEditor: document.getElementById("renderEditor"),
    editorSummaryChips: document.getElementById("editorSummaryChips"),
    workingCopyOutput: document.getElementById("workingCopyOutput"),
    exampleRow: document.getElementById("exampleRow"),
    promptInput: document.getElementById("promptInput"),
    simulateMode: document.getElementById("simulateMode"),
    cardTypeSelect: document.getElementById("cardTypeSelect"),
    templateTypeSelect: document.getElementById("templateTypeSelect"),
    generateButton: document.getElementById("generateButton"),
    validationScope: document.getElementById("validationScope"),
    errorBox: document.getElementById("errorBox"),
    renderMode: document.getElementById("renderMode"),
    streamHint: document.getElementById("streamHint"),
    previewCard: document.getElementById("previewCard"),
    validationChips: document.getElementById("validationChips"),
    validationList: document.getElementById("validationList"),
    rawOutput: document.getElementById("rawOutput"),
    parsedOutput: document.getElementById("parsedOutput"),
    normalizedOutput: document.getElementById("normalizedOutput"),
  };

  const state = {
    appMode: "creation",
    registrySource: null,
    workingRegistry: null,
    activeCardTypeId: "",
    activeExampleLabel: exampleInputs[0].label,
    activeTemplateId: "",
    validationPreferredCardType: "auto",
    validationPreferredTemplateType: "",
    validationSession: {
      status: "idle",
      controller: null,
      rawOutput: "",
      parsedCard: null,
      normalizedCard: null,
      validation: null,
      renderMode: "normal",
      error: "",
      registrySource: "disk",
    },
  };

  function deepClone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatJson(value) {
    if (value == null) {
      return "暂无内容";
    }

    return JSON.stringify(value, null, 2);
  }

  function ensureString(value) {
    if (typeof value === "string") {
      return value;
    }
    if (typeof value === "number" || typeof value === "boolean") {
      return String(value);
    }
    return "";
  }

  function normalizeIdentifier(value) {
    return ensureString(value)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_\-]+/g, "_")
      .replace(/_+/g, "_")
      .replace(/^_|_$/g, "");
  }

  function slugForField(value) {
    return normalizeIdentifier(value || "new_field") || "new_field";
  }

  function uniqueFieldName(baseName) {
    const schemaConfig = getActiveSchemaConfig();
    const fields = schemaConfig ? schemaConfig.fields : {};
    let index = 1;
    let nextName = baseName;

    while (Object.prototype.hasOwnProperty.call(fields, nextName)) {
      nextName = `${baseName}_${index}`;
      index += 1;
    }

    return nextName;
  }

  function getActiveWorkingType() {
    if (!state.workingRegistry) {
      return null;
    }
    return state.workingRegistry.types.find((item) => item.id === state.activeCardTypeId) || null;
  }

  function getWorkingTypeById(cardTypeId) {
    if (!state.workingRegistry) {
      return null;
    }
    return state.workingRegistry.types.find((item) => item.id === cardTypeId) || null;
  }

  function getSourceTypeById(cardTypeId) {
    if (!state.registrySource) {
      return null;
    }
    return state.registrySource.types.find((item) => item.id === cardTypeId) || null;
  }

  function getActiveWorkingTemplate() {
    const activeType = getActiveWorkingType();
    if (!activeType || !Array.isArray(activeType.templates)) {
      return null;
    }
    return activeType.templates.find((item) => item.id === state.activeTemplateId) || activeType.templates[0] || null;
  }

  function getTemplateOptionsByType(typeId) {
    const typeConfig = getWorkingTypeById(typeId);
    return Array.isArray(typeConfig?.templates) ? typeConfig.templates : [];
  }

  function getActiveSchemaConfig() {
    const activeTemplate = getActiveWorkingTemplate();
    const activeType = getActiveWorkingType();
    return activeTemplate?.schema || activeType?.schema || null;
  }

  function getCurrentTypeExportObject() {
    const activeType = getActiveWorkingType();
    if (!activeType || !state.workingRegistry) {
      return null;
    }

    return {
      shared: state.workingRegistry.shared,
      type: activeType,
      active_template: getActiveWorkingTemplate(),
      active_schema: getActiveSchemaConfig(),
    };
  }

  function buildPromptText(registry, preferredCardType, preferredTemplateType = "") {
    if (!registry) {
      return "";
    }

    const selectedType = registry.types.find((item) => item.id === preferredCardType) || null;
    const selectedTemplate = selectedType && Array.isArray(selectedType.templates)
      ? selectedType.templates.find((item) => item.id === preferredTemplateType) || null
      : null;
    const cardTypeInstruction = selectedType ? selectedType.forceInstruction : registry.shared.autoSelectionRule;
    const templateInstruction = selectedTemplate ? `当前 template_type：${selectedTemplate.id}。${selectedTemplate.instruction}` : "";
    const constraints = Array.isArray(registry.shared.globalConstraints) ? registry.shared.globalConstraints.join("；") : "";

    return [
      registry.shared.role,
      registry.shared.mission,
      registry.shared.outputRule,
      registry.shared.allowedTypesRule,
      cardTypeInstruction,
      templateInstruction,
      constraints ? `字段约束：${constraints}` : "",
      registry.shared.fallbackRule,
    ]
      .filter(Boolean)
      .join("\n");
  }

  function setError(message) {
    if (!message) {
      elements.errorBox.hidden = true;
      elements.errorBox.textContent = "";
      return;
    }

    elements.errorBox.hidden = false;
    elements.errorBox.textContent = message;
  }

  function setGenerating(isGenerating) {
    elements.generateButton.disabled = isGenerating;
    elements.generateButton.textContent = isGenerating ? "验证中..." : "开始验证";
  }

  function riskClass(level) {
    if (level === "high") {
      return "is-high";
    }
    if (level === "medium") {
      return "is-medium";
    }
    return "is-low";
  }

  function renderSummaryCard(card, extraClass = "") {
    const bullets = Array.isArray(card.bullets) ? card.bullets : [];
    const tags = Array.isArray(card.tags) ? card.tags : [];
    const hazards = Array.isArray(card.hazards) ? card.hazards : [];
    const actions = Array.isArray(card.actions) ? card.actions : [];
    const references = Array.isArray(card.references) ? card.references.filter(Boolean) : [];
    const causes = Array.isArray(card.causes) ? card.causes : [];
    const isStreaming = extraClass.includes("is-streaming");
    const hasTemplateContent = Boolean(hazards.length || actions.length || references.length || causes.length || card.status || card.responsible_party || card.deadline);
    const templateType = card.template_type || (hasTemplateContent ? "identify" : "default");

    const renderList = (title, items) =>
      items.length
        ? `
          <section class="hazard-section">
            <strong>${escapeHtml(title)}</strong>
            <ul class="card-bullet-list">${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
          </section>
        `
        : "";

    const templateSections = hasTemplateContent
      ? `
          ${renderList("隐患描述", hazards)}
          ${renderList("整改建议", actions)}
          ${renderList("相关依据", references)}
          ${renderList("原因分析", causes)}
        `
      : '';

    return `
      <article class="preview-card summary-card ${extraClass}">
        <div class="preview-card-head">
          <div class="preview-card-copy">
            <p class="demo-eyebrow">${isStreaming ? "Streaming Summary" : "Summary Card"}</p>
            <h3>${escapeHtml(card.title || "标题生成中…")}</h3>
            <p>${escapeHtml(card.subtitle || (isStreaming ? "副标题生成中…" : hasTemplateContent ? templateType : ""))}</p>
          </div>
          <span class="risk-pill ${riskClass(card.risk_level)}">${escapeHtml(card.risk_level || "low")}</span>
        </div>
        <p class="status-copy">${escapeHtml(card.summary || "摘要生成中…")}</p>
        ${templateSections}
        ${
          bullets.length
            ? `<ul class="card-bullet-list">${bullets.map((item) => `<li>${escapeHtml(item || "要点生成中…")}</li>`).join("")}</ul>`
            : isStreaming && !hasTemplateContent
              ? '<ul class="card-bullet-list card-bullet-placeholder"><li>要点生成中…</li></ul>'
              : ""
        }
        <div class="tag-row">${
          tags.length
            ? tags.map((item) => `<span class="tag-chip">${escapeHtml(item)}</span>`).join("")
            : isStreaming
              ? '<span class="tag-chip">生成中</span>'
              : ""
        }${hasTemplateContent ? `<span class="tag-chip">${escapeHtml(templateType)}</span>` : ''}${card.status ? `<span class="tag-chip">${escapeHtml(card.status)}</span>` : ""}${card.responsible_party ? `<span class="tag-chip">${escapeHtml(card.responsible_party)}</span>` : ""}${card.deadline ? `<span class="tag-chip">${escapeHtml(card.deadline)}</span>` : ""}</div>
      </article>
    `;
  }

  function renderMetricCard(card, extraClass = "") {
    const tags = Array.isArray(card.tags) ? card.tags : [];
    const isStreaming = extraClass.includes("is-streaming");

    return `
      <article class="preview-card metric-card ${extraClass}">
        <div class="preview-card-head">
          <div class="preview-card-copy">
            <p class="demo-eyebrow">${isStreaming ? "Streaming Metric" : "Metric Card"}</p>
            <h3>${escapeHtml(card.title || "标题生成中…")}</h3>
            <p>${escapeHtml(card.subtitle || (isStreaming ? "副标题生成中…" : ""))}</p>
          </div>
          <span class="risk-pill ${riskClass(card.risk_level)}">${escapeHtml(card.risk_level || "low")}</span>
        </div>
        <div class="metric-main">
          <p class="metric-value">${escapeHtml(card.metric_value || "…")}</p>
          <p class="metric-subtitle">${escapeHtml(card.metric_label || "指标生成中…")}</p>
          <span class="metric-trend is-${escapeHtml(card.trend || "flat")}">${escapeHtml(card.trend_text || "趋势生成中…")}</span>
        </div>
        <p class="metric-summary">${escapeHtml(card.summary || "解读生成中…")}</p>
        <div class="tag-row">${
          tags.length
            ? tags.map((item) => `<span class="tag-chip">${escapeHtml(item)}</span>`).join("")
            : isStreaming
              ? '<span class="tag-chip">生成中</span>'
              : ""
        }</div>
      </article>
    `;
  }

  function extractStreamingValue(rawText, fieldName) {
    const escapedField = fieldName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(`"${escapedField}"\\s*:\\s*"([^"\\\\]*(?:\\\\.[^"\\\\]*)*)`);
    const match = String(rawText || "").match(pattern);
    return match ? match[1].replace(/\\n/g, " ").trim() : "";
  }

  function extractStreamingEnum(rawText, fieldName, allowedValues, fallbackValue) {
    const value = extractStreamingValue(rawText, fieldName);
    return allowedValues.includes(value) ? value : fallbackValue;
  }

  function extractStreamingArray(rawText, fieldName) {
    const escapedField = fieldName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const match = String(rawText || "").match(new RegExp(`"${escapedField}"\\s*:\\s*\\[([\\s\\S]*?)\\]`));
    if (!match || !match[1]) {
      return [];
    }
    const items = [];
    const itemPattern = /"([^"\\]*(?:\\.[^"\\]*)*)"/g;
    let itemMatch;
    while ((itemMatch = itemPattern.exec(match[1])) !== null) {
      items.push(itemMatch[1].replace(/\\n/g, " ").trim());
    }
    return items;
  }

  function buildStreamingCard(rawText) {
    const raw = String(rawText || "");
    const cardType = extractStreamingEnum(raw, "card_type", ["summary", "metric"], "summary");
    const baseCard = {
      card_type: cardType,
      template_type: extractStreamingEnum(raw, "template_type", ["default", "identify", "rectify", "violation"], "default"),
      title: extractStreamingValue(raw, "title"),
      subtitle: extractStreamingValue(raw, "subtitle"),
      summary: extractStreamingValue(raw, "summary"),
      bullets: extractStreamingArray(raw, "bullets"),
      tags: extractStreamingArray(raw, "tags"),
      risk_level: extractStreamingEnum(raw, "risk_level", ["low", "medium", "high"], "low"),
      metric_value: extractStreamingValue(raw, "metric_value"),
      metric_label: extractStreamingValue(raw, "metric_label"),
      trend: extractStreamingEnum(raw, "trend", ["up", "down", "flat"], "flat"),
      trend_text: extractStreamingValue(raw, "trend_text"),
    };

    const hasSummaryContent = baseCard.title || baseCard.subtitle || baseCard.summary || baseCard.bullets.length || baseCard.tags.length;
    const hasMetricContent = baseCard.title || baseCard.metric_value || baseCard.metric_label || baseCard.summary || baseCard.tags.length;

    if (!hasSummaryContent && !hasMetricContent) {
      return null;
    }

    return baseCard;
  }

  function renderHazardCard(card, extraClass = "") {
    const hazards = Array.isArray(card.hazards) ? card.hazards : [];
    const actions = Array.isArray(card.actions) ? card.actions : [];
    const references = Array.isArray(card.references) ? card.references : [];
    const causes = Array.isArray(card.causes) ? card.causes : [];

    const renderList = (title, items) =>
      items.length
        ? `
          <section class="hazard-section">
            <strong>${escapeHtml(title)}</strong>
            <ul class="card-bullet-list">${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
          </section>
        `
        : "";

    return `
      <article class="preview-card hazard-card ${extraClass}">
        <div class="preview-card-head">
          <div class="preview-card-copy">
            <p class="demo-eyebrow">Hazard Card</p>
            <h3>${escapeHtml(card.title || "未命名隐患卡")}</h3>
            <p>${escapeHtml(card.subtitle || card.template_type || "")}</p>
          </div>
          <span class="risk-pill ${riskClass(card.risk_level)}">${escapeHtml(card.risk_level || "medium")}</span>
        </div>
        <p class="status-copy">${escapeHtml(card.summary || "暂无总结")}</p>
        ${renderList("隐患描述", hazards)}
        ${renderList("整改建议", actions)}
        ${renderList("相关依据", references)}
        ${renderList("原因分析", causes)}
        <div class="tag-row">${card.template_type ? `<span class="tag-chip">${escapeHtml(card.template_type)}</span>` : ""}${card.status ? `<span class="tag-chip">${escapeHtml(card.status)}</span>` : ""}${card.responsible_party ? `<span class="tag-chip">${escapeHtml(card.responsible_party)}</span>` : ""}${card.deadline ? `<span class="tag-chip">${escapeHtml(card.deadline)}</span>` : ""}</div>
      </article>
    `;
  }

  function renderCard(card, mode) {
    if (!card || typeof card !== "object") {
      elements.previewCard.innerHTML = '<div class="preview-state">等待结构化结果…</div>';
      return;
    }

    const typeConfig = getWorkingTypeById(card.card_type);
    const renderer = typeConfig?.renderer || (card.card_type === "metric" ? "metric-card" : "summary-card");
    const extraClass = mode === "fallback" ? "fallback-card" : "";

    elements.renderMode.textContent = mode === "fallback" ? "当前渲染：Fallback" : `当前渲染：${card.card_type || "unknown"}`;
    elements.renderMode.className = `render-badge ${mode === "fallback" ? "is-fallback" : "is-normal"}`;

    if (renderer === "metric-card") {
      elements.previewCard.innerHTML = renderMetricCard(card, extraClass);
      return;
    }

    elements.previewCard.innerHTML = renderSummaryCard(card, extraClass);
  }

  function renderStreamingCard(rawText) {
    const streamingCard = buildStreamingCard(rawText);
    if (!streamingCard) {
      elements.previewCard.innerHTML = '<div class="preview-state">流式输出中，卡片正在成型…</div>';
      elements.renderMode.textContent = '流式预览';
      elements.renderMode.className = 'render-badge is-normal';
      return;
    }

    const renderer = streamingCard.card_type === 'metric' ? renderMetricCard : renderSummaryCard;
    elements.previewCard.innerHTML = renderer(streamingCard, 'is-streaming');
    elements.renderMode.textContent = `流式预览：${streamingCard.card_type || 'summary'}`;
    elements.renderMode.className = 'render-badge is-normal';
  }

  function renderValidation(validation) {
    if (!validation) {
      elements.validationChips.innerHTML = '<span class="validation-chip is-warn">等待结构化结果</span>';
      elements.validationList.innerHTML = '<li class="validation-empty">流式输出尚未形成完整 JSON。</li>';
      return;
    }

    const chips = [
      {
        label: validation.parse_success ? "JSON 解析成功" : "JSON 解析失败",
        state: validation.parse_success ? "is-ok" : "is-error",
      },
      {
        label: validation.schema_passed ? "Schema 通过" : "Schema 需修正",
        state: validation.schema_passed ? "is-ok" : "is-warn",
      },
      {
        label: validation.fallback_triggered ? "已触发降级" : "未触发降级",
        state: validation.fallback_triggered ? "is-warn" : "is-ok",
      },
    ];

    elements.validationChips.innerHTML = chips
      .map((chip) => `<span class="validation-chip ${chip.state}">${escapeHtml(chip.label)}</span>`)
      .join("");

    const items = [];

    if (validation.card_type_before || validation.card_type_after) {
      items.push(`卡片类型：${validation.card_type_before || "无"} → ${validation.card_type_after || "无"}`);
    }

    if (Array.isArray(validation.defaults_applied) && validation.defaults_applied.length) {
      items.push(`默认值补齐：${validation.defaults_applied.join("、")}`);
    }

    if (Array.isArray(validation.truncations) && validation.truncations.length) {
      items.push(`发生截断：${validation.truncations.join("、")}`);
    }

    if (Array.isArray(validation.warnings) && validation.warnings.length) {
      items.push(...validation.warnings.map((item) => `提示：${item}`));
    }

    if (Array.isArray(validation.errors) && validation.errors.length) {
      items.push(...validation.errors.map((item) => `错误：${item}`));
    }

    elements.validationList.innerHTML = items.length
      ? items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")
      : '<li class="validation-empty">本次没有额外修正动作。</li>';
  }

  function renderHealth(data) {
    const chips = [
      {
        label: data.configured ? "API Key 已配置" : "API Key 未配置",
        state: data.configured ? "is-ok" : "is-warn",
      },
      {
        label: `模型：${data.model || "未设置"}`,
        state: "is-ok",
      },
    ];

    elements.configStatus.innerHTML = chips
      .map((chip) => `<span class="status-chip ${chip.state}">${escapeHtml(chip.label)}</span>`)
      .join("");

    elements.metaList.innerHTML = [`Base URL：${data.base_url || "未设置"}`, `Max Tokens：${data.max_tokens || "未设置"}`]
      .map((item) => `<li>${escapeHtml(item)}</li>`)
      .join("");
  }

  function resetValidationState() {
    state.validationSession = {
      status: "idle",
      controller: null,
      rawOutput: "",
      parsedCard: null,
      normalizedCard: null,
      validation: null,
      renderMode: "normal",
      error: "",
      registrySource: "disk",
    };

    setError("");
    elements.rawOutput.textContent = "等待模型返回...";
    elements.parsedOutput.textContent = "等待解析结果...";
    elements.normalizedOutput.textContent = "等待归一化结果...";
    elements.renderMode.textContent = "等待验证";
    elements.renderMode.className = "render-badge is-normal";
    elements.streamHint.textContent = "还未开始流式验证";
    elements.previewCard.innerHTML = '<div class="preview-state">点击按钮后，这里会出现结构化卡片。</div>';
    renderValidation(null);
    updateValidationScope();
  }

  function updateValidationScope() {
    const activeType = getActiveWorkingType();
    const activeTemplate = getActiveWorkingTemplate();
    const typeId = elements.cardTypeSelect.value || state.validationPreferredCardType || "auto";
    const scopeType = typeId === "auto" ? "自动判断" : typeId;
    const activeEditorType = activeType ? activeType.id : "未选择";
    const templateLabel = activeTemplate ? activeTemplate.id : "未选择";

    elements.validationScope.textContent = `当前编辑：${activeEditorType} / ${templateLabel}；当前验证：${scopeType}${elements.templateTypeSelect.value ? ` / ${elements.templateTypeSelect.value}` : ""}；不会写回磁盘 registry。`;
  }

  function updateModeView() {
    const creationActive = state.appMode === "creation";
    elements.creationTab.classList.toggle("is-active", creationActive);
    elements.validationTab.classList.toggle("is-active", !creationActive);
    elements.creationTab.setAttribute("aria-selected", String(creationActive));
    elements.validationTab.setAttribute("aria-selected", String(!creationActive));
    elements.creationView.hidden = !creationActive;
    elements.validationView.hidden = creationActive;
    elements.modeCaption.textContent = creationActive
      ? "当前模式：编辑 cardtype 定义与工作副本。"
      : "当前模式：用当前工作副本做真实流式验证。";
  }

  function renderExamples() {
    elements.exampleRow.innerHTML = exampleInputs
      .map(
        (item) => `
          <button
            class="example-chip ${item.label === state.activeExampleLabel ? "is-active" : ""}"
            type="button"
            data-example-label="${escapeHtml(item.label)}"
          >
            ${escapeHtml(item.label)}
          </button>
        `
      )
      .join("");

    elements.exampleRow.querySelectorAll("[data-example-label]").forEach((button) => {
      button.addEventListener("click", () => {
        const label = button.dataset.exampleLabel;
        const nextExample = exampleInputs.find((item) => item.label === label);
        if (!nextExample) {
          return;
        }

        state.activeExampleLabel = nextExample.label;
        elements.promptInput.value = nextExample.value;
        renderExamples();
      });
    });
  }

  function renderEditorTypeList() {
    if (!state.workingRegistry) {
      return;
    }

    elements.editorTypeList.innerHTML = state.workingRegistry.types
      .map(
        (item) => `
          <button class="type-list-item ${item.id === state.activeCardTypeId ? "is-active" : ""}" type="button" data-type-id="${escapeHtml(item.id)}">
            <strong>${escapeHtml(item.label || item.id)}</strong>
            <span>${escapeHtml(item.id)}</span>
          </button>
        `
      )
      .join("");

    elements.editorTypeList.querySelectorAll("[data-type-id]").forEach((button) => {
      button.addEventListener("click", () => {
        state.activeCardTypeId = button.dataset.typeId;
        renderCreationPanel();
        syncValidationSelectOptions();
      });
    });
  }

  function renderTypeMetaEditor() {
    const activeType = getActiveWorkingType();
    if (!activeType) {
      elements.typeMetaEditor.innerHTML = "";
      return;
    }

    elements.typeMetaEditor.innerHTML = `
      <label class="field-label">
        id
        <input class="select-input" type="text" data-type-meta="id" value="${escapeHtml(activeType.id)}" />
      </label>
      <label class="field-label">
        名称
        <input class="select-input" type="text" data-type-meta="label" value="${escapeHtml(activeType.label || "")}" />
      </label>
      <label class="field-label editor-grid-span-2">
        用途
        <textarea class="prompt-input compact-textarea" data-type-meta="description">${escapeHtml(activeType.description || "")}</textarea>
      </label>
    `;

    elements.typeMetaEditor.querySelectorAll("[data-type-meta]").forEach((input) => {
      const fieldName = input.dataset.typeMeta;

      if (fieldName === "id") {
        input.addEventListener("change", () => {
          const nextId = normalizeIdentifier(input.value) || activeType.id;
          if (nextId !== activeType.id && getWorkingTypeById(nextId)) {
            input.value = activeType.id;
            return;
          }

          const oldId = activeType.id;
          activeType.id = nextId;
          if (activeType.schema?.fields?.card_type?.type === "const") {
            activeType.schema.fields.card_type.value = nextId;
          }
          (activeType.templates || []).forEach((template) => {
            if (template.schema?.fields?.card_type?.type === 'const') {
              template.schema.fields.card_type.value = nextId;
            }
          });
          if (state.activeCardTypeId === oldId) {
            state.activeCardTypeId = nextId;
          }
          if (state.validationPreferredCardType === oldId) {
            state.validationPreferredCardType = nextId;
          }
          syncTemplateList(activeType);
          renderCreationPanel();
          syncValidationSelectOptions();
        });
        return;
      }

      input.addEventListener("input", () => {
        activeType[fieldName] = input.value;
        refreshCreationDerivedViews();
        renderEditorTypeList();
      });
    });
  }

  function syncTemplateList(activeType) {
    if (!Array.isArray(activeType?.templates)) {
      activeType.templates = [];
    }
  }

  function renderSharedPromptEditor() {
    if (!state.workingRegistry) {
      elements.sharedPromptEditor.innerHTML = "";
      return;
    }

    const shared = state.workingRegistry.shared;
    const constraintsText = Array.isArray(shared.globalConstraints) ? shared.globalConstraints.join("\n") : "";

    elements.sharedPromptEditor.innerHTML = `
      <label class="field-label">
        role
        <textarea class="prompt-input compact-textarea" data-shared-field="role">${escapeHtml(shared.role || "")}</textarea>
      </label>
      <label class="field-label">
        mission
        <textarea class="prompt-input compact-textarea" data-shared-field="mission">${escapeHtml(shared.mission || "")}</textarea>
      </label>
      <label class="field-label">
        outputRule
        <textarea class="prompt-input compact-textarea" data-shared-field="outputRule">${escapeHtml(shared.outputRule || "")}</textarea>
      </label>
      <label class="field-label">
        allowedTypesRule
        <textarea class="prompt-input compact-textarea" data-shared-field="allowedTypesRule">${escapeHtml(shared.allowedTypesRule || "")}</textarea>
      </label>
      <label class="field-label">
        autoSelectionRule
        <textarea class="prompt-input compact-textarea" data-shared-field="autoSelectionRule">${escapeHtml(shared.autoSelectionRule || "")}</textarea>
      </label>
      <label class="field-label">
        globalConstraints
        <textarea class="prompt-input compact-textarea" data-shared-array="globalConstraints">${escapeHtml(constraintsText)}</textarea>
      </label>
      <label class="field-label">
        fallbackRule
        <textarea class="prompt-input compact-textarea" data-shared-field="fallbackRule">${escapeHtml(shared.fallbackRule || "")}</textarea>
      </label>
    `;

    elements.sharedPromptEditor.querySelectorAll("[data-shared-field]").forEach((input) => {
      const fieldName = input.dataset.sharedField;
      input.addEventListener("input", () => {
        state.workingRegistry.shared[fieldName] = input.value;
        refreshCreationDerivedViews();
      });
    });

    elements.sharedPromptEditor.querySelectorAll("[data-shared-array]").forEach((input) => {
      const fieldName = input.dataset.sharedArray;
      input.addEventListener("input", () => {
        state.workingRegistry.shared[fieldName] = input.value
          .split("\n")
          .map((item) => item.trim())
          .filter(Boolean);
        refreshCreationDerivedViews();
      });
    });
  }

  function renderTypePromptEditor() {
    const activeType = getActiveWorkingType();
    if (!activeType || !state.workingRegistry) {
      elements.typePromptEditor.innerHTML = "";
      return;
    }

    elements.typePromptEditor.innerHTML = `
      <label class="field-label">
        forceInstruction
        <textarea class="prompt-input compact-textarea" data-type-prompt="forceInstruction">${escapeHtml(activeType.forceInstruction || "")}</textarea>
      </label>
      <label class="field-label">
        autoHint
        <textarea class="prompt-input compact-textarea" data-type-prompt="autoHint">${escapeHtml(activeType.autoHint || "")}</textarea>
      </label>
      <div class="surface-card prompt-preview-card">
        <div class="panel-head compact">
          <p class="section-kicker">运行预览</p>
          <h3 class="section-title">当前 prompt</h3>
        </div>
        <pre id="promptPreviewOutput" class="cardtype-code">${escapeHtml(buildPromptText(state.workingRegistry, activeType.id))}</pre>
      </div>
    `;

    elements.typePromptEditor.querySelectorAll("[data-type-prompt]").forEach((input) => {
      const fieldName = input.dataset.typePrompt;
      input.addEventListener("input", () => {
        activeType[fieldName] = input.value;
        refreshCreationDerivedViews();
      });
    });
  }

  function createFieldOptions(type, fieldConfig) {
    if (type === "const") {
      return `
        <label class="field-label">
          固定值
          <input class="select-input" type="text" data-field-prop="value" value="${escapeHtml(fieldConfig.value || "")}" />
        </label>
      `;
    }

    if (type === "enum") {
      return `
        <label class="field-label">
          枚举值
          <input class="select-input" type="text" data-field-enum="values" value="${escapeHtml(Array.isArray(fieldConfig.values) ? fieldConfig.values.join(", ") : "")}" />
        </label>
        <label class="field-label">
          默认值
          <input class="select-input" type="text" data-field-prop="default" value="${escapeHtml(fieldConfig.default || "")}" />
        </label>
      `;
    }

    if (type === "string[]") {
      return `
        <label class="field-label">
          默认值
          <input class="select-input" type="text" data-field-array-default="default" value="${escapeHtml(Array.isArray(fieldConfig.default) ? fieldConfig.default.join(", ") : "")}" />
        </label>
        <label class="field-label">
          maxItems
          <input class="select-input" type="number" min="1" data-field-number="maxItems" value="${escapeHtml(fieldConfig.maxItems || 3)}" />
        </label>
        <label class="field-label">
          itemMaxLength
          <input class="select-input" type="number" min="1" data-field-number="itemMaxLength" value="${escapeHtml(fieldConfig.itemMaxLength || 30)}" />
        </label>
      `;
    }

    return `
      <label class="field-label">
        默认值
        <input class="select-input" type="text" data-field-prop="default" value="${escapeHtml(fieldConfig.default || "")}" />
      </label>
      <label class="field-label">
        maxLength
        <input class="select-input" type="number" min="1" data-field-number="maxLength" value="${escapeHtml(fieldConfig.maxLength || 90)}" />
      </label>
    `;
  }

  function normalizeFieldConfigByType(fieldConfig, nextType) {
    const description = fieldConfig.description || "";

    if (nextType === "const") {
      return {
        type: "const",
        value: fieldConfig.value || fieldConfig.default || "",
        description,
      };
    }

    if (nextType === "enum") {
      const values = Array.isArray(fieldConfig.values) && fieldConfig.values.length ? fieldConfig.values : ["low", "medium", "high"];
      return {
        type: "enum",
        values,
        default: fieldConfig.default || values[0],
        description,
      };
    }

    if (nextType === "string[]") {
      return {
        type: "string[]",
        maxItems: fieldConfig.maxItems || 3,
        itemMaxLength: fieldConfig.itemMaxLength || 30,
        default: Array.isArray(fieldConfig.default) ? fieldConfig.default : [],
        description,
      };
    }

    return {
      type: "string",
      maxLength: fieldConfig.maxLength || 90,
      default: ensureString(fieldConfig.default || ""),
      description,
    };
  }

  function renderTemplateListPanel() {
    const activeType = getActiveWorkingType();
    if (!elements.templateListPanel || !activeType) {
      return;
    }

    const templates = Array.isArray(activeType.templates) ? activeType.templates : [];
    elements.templateListPanel.innerHTML = `
      <div class="template-list-head">
        <button class="btn ghost" type="button" id="templateListAddButton">新增方案</button>
      </div>
      <div class="template-list-grid">
        ${templates.map((item) => `
          <button class="type-list-item ${item.id === state.activeTemplateId ? 'is-active' : ''}" type="button" data-template-id="${escapeHtml(item.id)}">
            <strong>${escapeHtml(item.label || item.id)}</strong>
            <span>${escapeHtml(item.id)}</span>
          </button>
        `).join('')}
      </div>
    `;

    elements.templateListPanel.querySelectorAll('[data-template-id]').forEach((button) => {
      button.addEventListener('click', () => {
        state.activeTemplateId = button.dataset.templateId;
        renderTemplateListPanel();
        renderTemplatePromptEditor();
        renderSchemaEditor();
        refreshCreationDerivedViews();
      });
    });

    elements.templateListPanel.querySelector('#templateListAddButton')?.addEventListener('click', () => {
      const nextIdBase = 'template';
      let nextId = nextIdBase;
      let counter = 1;
      while ((activeType.templates || []).some((item) => item.id === nextId)) {
        nextId = `${nextIdBase}_${counter}`;
        counter += 1;
      }
      activeType.templates = activeType.templates || [];
      activeType.templates.push({ id: nextId, label: `方案 ${activeType.templates.length + 1}`, instruction: '' });
      state.activeTemplateId = nextId;
      syncTemplateEnumField(activeType);
      renderTemplateListPanel();
      renderTemplatePromptEditor();
      renderSchemaEditor();
      refreshCreationDerivedViews();
      syncValidationSelectOptions();
    });
  }

  function renderTemplatePromptEditor() {
    const activeTemplate = getActiveWorkingTemplate();
    const activeType = getActiveWorkingType();
    if (!elements.templatePromptEditor || !activeType) {
      return;
    }

    if (!activeTemplate) {
      elements.templatePromptEditor.innerHTML = '<div class="preview-state">当前类型没有模板方案。</div>';
      return;
    }

    elements.templatePromptEditor.innerHTML = `
      <label class="field-label">
        当前方案
        <div class="template-toolbar">
          <select class="select-input" id="editorTemplateSelect">
            ${(activeType.templates || []).map((item) => `<option value="${escapeHtml(item.id)}" ${item.id === activeTemplate.id ? "selected" : ""}>${escapeHtml(item.label || item.id)}</option>`).join("")}
          </select>
          <button class="btn ghost" type="button" id="addTemplateButton">新增方案</button>
          <button class="btn ghost danger-button" type="button" id="removeTemplateButton">删除方案</button>
        </div>
      </label>
      <label class="field-label">
        方案标识
        <input class="select-input" type="text" id="templateIdInput" value="${escapeHtml(activeTemplate.id || "")}" />
      </label>
      <label class="field-label">
        方案名称
        <input class="select-input" type="text" id="templateLabelInput" value="${escapeHtml(activeTemplate.label || "")}" />
      </label>
      <label class="field-label">
        instruction
        <textarea class="prompt-input compact-textarea" id="templateInstructionInput">${escapeHtml(activeTemplate.instruction || "")}</textarea>
      </label>
    `;

    elements.templatePromptEditor.querySelector('#editorTemplateSelect')?.addEventListener('change', (event) => {
      state.activeTemplateId = event.target.value;
      renderTemplateListPanel();
      renderTemplatePromptEditor();
      renderSchemaEditor();
      refreshCreationDerivedViews();
    });

    elements.templatePromptEditor.querySelector('#addTemplateButton')?.addEventListener('click', () => {
      const nextIdBase = 'template';
      let nextId = nextIdBase;
      let counter = 1;
      while ((activeType.templates || []).some((item) => item.id === nextId)) {
        nextId = `${nextIdBase}_${counter}`;
        counter += 1;
      }
      activeType.templates = activeType.templates || [];
      activeType.templates.push({ id: nextId, label: `方案 ${activeType.templates.length + 1}`, instruction: '' });
      state.activeTemplateId = nextId;
      syncTemplateEnumField(activeType);
      renderTemplateListPanel();
      refreshCreationDerivedViews();
      renderTemplatePromptEditor();
      syncValidationSelectOptions();
    });

    elements.templatePromptEditor.querySelector('#removeTemplateButton')?.addEventListener('click', () => {
      if (!Array.isArray(activeType.templates) || activeType.templates.length <= 1) {
        return;
      }
      activeType.templates = activeType.templates.filter((item) => item.id !== activeTemplate.id);
      state.activeTemplateId = activeType.templates[0]?.id || '';
      syncTemplateList(activeType);
      renderTemplateListPanel();
      refreshCreationDerivedViews();
      renderTemplatePromptEditor();
      syncValidationSelectOptions();
    });

    elements.templatePromptEditor.querySelector('#templateIdInput')?.addEventListener('change', (event) => {
      const nextId = normalizeIdentifier(event.target.value) || activeTemplate.id;
      if ((activeType.templates || []).some((item) => item !== activeTemplate && item.id === nextId)) {
        event.target.value = activeTemplate.id;
        return;
      }
      activeTemplate.id = nextId;
      state.activeTemplateId = nextId;
      syncTemplateList(activeType);
      renderTemplateListPanel();
      refreshCreationDerivedViews();
      renderTemplatePromptEditor();
      syncValidationSelectOptions();
    });

    elements.templatePromptEditor.querySelector('#templateLabelInput')?.addEventListener('input', (event) => {
      activeTemplate.label = event.target.value;
      renderTemplateListPanel();
      refreshCreationDerivedViews();
      renderTemplatePromptEditor();
      syncValidationSelectOptions();
    });

    elements.templatePromptEditor.querySelector('#templateInstructionInput')?.addEventListener('input', (event) => {
      const nextTemplate = getActiveWorkingTemplate();
      if (!nextTemplate) {
        return;
      }
      nextTemplate.instruction = event.target.value;
      refreshCreationDerivedViews();
    });
  }

  function renderSchemaEditor() {
    const activeType = getActiveWorkingType();
    const schemaConfig = getActiveSchemaConfig();
    if (!activeType || !schemaConfig) {
      elements.schemaEditor.innerHTML = "";
      return;
    }

    const requiredSet = new Set(schemaConfig.required || []);
    const fieldsHtml = `
      <div class="schema-table-head">
        <span>字段</span>
        <span>类型</span>
        <span>规则与说明</span>
        <span>操作</span>
      </div>
      ${Object.entries(schemaConfig.fields)
        .map(([fieldName, fieldConfig]) => {
          return `
            <article class="schema-field-row" data-field-card="${escapeHtml(fieldName)}">
              <div class="schema-row-main">
                <label class="field-label schema-inline-field">
                  <span class="sr-only">字段名</span>
                  <input class="select-input" type="text" data-field-rename="${escapeHtml(fieldName)}" value="${escapeHtml(fieldName)}" />
                </label>
                <label class="field-label schema-inline-type">
                  <span class="sr-only">字段类型</span>
                  <select class="select-input" data-field-type="${escapeHtml(fieldName)}">
                    <option value="string" ${fieldConfig.type === "string" ? "selected" : ""}>string</option>
                    <option value="string[]" ${fieldConfig.type === "string[]" ? "selected" : ""}>string[]</option>
                    <option value="enum" ${fieldConfig.type === "enum" ? "selected" : ""}>enum</option>
                    <option value="const" ${fieldConfig.type === "const" ? "selected" : ""}>const</option>
                  </select>
                </label>
                <div class="schema-row-config">
                  <label class="field-label schema-inline-description">
                    <span class="sr-only">字段说明</span>
                    <input class="select-input" type="text" data-field-prop="description" data-field-name="${escapeHtml(fieldName)}" value="${escapeHtml(fieldConfig.description || "")}" />
                  </label>
                  <div class="schema-row-options">${createFieldOptions(fieldConfig.type, fieldConfig)}</div>
                </div>
                <div class="schema-row-actions">
                  <label class="schema-check">
                    <input type="checkbox" data-field-required="${escapeHtml(fieldName)}" ${requiredSet.has(fieldName) ? "checked" : ""} />
                    必填
                  </label>
                  <button class="btn ghost danger-button" type="button" data-remove-field="${escapeHtml(fieldName)}">删除</button>
                </div>
              </div>
            </article>
          `;
        })
        .join("")}
    `;

    elements.schemaEditor.innerHTML = Object.keys(schemaConfig.fields || {}).length
      ? fieldsHtml
      : '<div class="preview-state">当前没有字段定义。</div>';

    elements.schemaEditor.querySelectorAll("[data-field-required]").forEach((input) => {
      input.addEventListener("change", () => {
        const fieldName = input.dataset.fieldRequired;
        const required = new Set(schemaConfig.required || []);
        if (input.checked) {
          required.add(fieldName);
        } else {
          required.delete(fieldName);
        }
        schemaConfig.required = Array.from(required);
        renderSchemaEditor();
        refreshCreationDerivedViews();
      });
    });

    elements.schemaEditor.querySelectorAll("[data-remove-field]").forEach((button) => {
      button.addEventListener("click", () => {
        const fieldName = button.dataset.removeField;
        delete schemaConfig.fields[fieldName];
        schemaConfig.required = (schemaConfig.required || []).filter((item) => item !== fieldName);
        renderSchemaEditor();
        refreshCreationDerivedViews();
      });
    });

    elements.schemaEditor.querySelectorAll("[data-field-rename]").forEach((input) => {
      input.addEventListener("change", () => {
        const oldName = input.dataset.fieldRename;
        const nextName = slugForField(input.value) || oldName;
        if (nextName === oldName) {
          input.value = oldName;
          return;
        }
        if (Object.prototype.hasOwnProperty.call(schemaConfig.fields, nextName)) {
          renderSchemaEditor();
          return;
        }

        const nextFields = {};
        Object.entries(schemaConfig.fields).forEach(([key, value]) => {
          nextFields[key === oldName ? nextName : key] = value;
        });
        schemaConfig.fields = nextFields;
        schemaConfig.required = (schemaConfig.required || []).map((item) => (item === oldName ? nextName : item));
        renderSchemaEditor();
        refreshCreationDerivedViews();
      });
    });

    elements.schemaEditor.querySelectorAll("[data-field-type]").forEach((select) => {
      select.addEventListener("change", () => {
        const fieldName = select.dataset.fieldType;
        schemaConfig.fields[fieldName] = normalizeFieldConfigByType(schemaConfig.fields[fieldName], select.value);
        renderSchemaEditor();
        refreshCreationDerivedViews();
      });
    });

    elements.schemaEditor.querySelectorAll("[data-field-prop]").forEach((input) => {
      const fieldName = input.dataset.fieldName || input.closest("[data-field-card]")?.dataset.fieldCard;
      const propName = input.dataset.fieldProp;

      input.addEventListener("input", () => {
        if (!fieldName || !schemaConfig.fields[fieldName]) {
          return;
        }
        schemaConfig.fields[fieldName][propName] = input.value;
        refreshCreationDerivedViews();
      });
    });

    elements.schemaEditor.querySelectorAll("[data-field-number]").forEach((input) => {
      const fieldName = input.closest("[data-field-card]")?.dataset.fieldCard;
      const propName = input.dataset.fieldNumber;

      input.addEventListener("input", () => {
        if (!fieldName || !schemaConfig.fields[fieldName]) {
          return;
        }
        const nextValue = Math.max(1, Number(input.value) || 1);
        schemaConfig.fields[fieldName][propName] = nextValue;
        refreshCreationDerivedViews();
      });
    });

    elements.schemaEditor.querySelectorAll("[data-field-enum]").forEach((input) => {
      const fieldName = input.closest("[data-field-card]")?.dataset.fieldCard;

      input.addEventListener("input", () => {
        if (!fieldName || !schemaConfig.fields[fieldName]) {
          return;
        }
        const values = input.value
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean);
        schemaConfig.fields[fieldName].values = values.length ? values : ["default"];
        if (!schemaConfig.fields[fieldName].values.includes(schemaConfig.fields[fieldName].default)) {
          schemaConfig.fields[fieldName].default = schemaConfig.fields[fieldName].values[0];
        }
        refreshCreationDerivedViews();
      });
    });

    elements.schemaEditor.querySelectorAll("[data-field-array-default]").forEach((input) => {
      const fieldName = input.closest("[data-field-card]")?.dataset.fieldCard;

      input.addEventListener("input", () => {
        if (!fieldName || !schemaConfig.fields[fieldName]) {
          return;
        }
        schemaConfig.fields[fieldName].default = input.value
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean);
        refreshCreationDerivedViews();
      });
    });
  }

  function renderRenderEditor() {
    const activeType = getActiveWorkingType();
    if (!activeType) {
      elements.renderEditor.innerHTML = "";
      return;
    }

    elements.renderEditor.innerHTML = `
      <label class="field-label">
        renderer
        <select class="select-input" id="rendererSelect">
          <option value="summary-card" ${activeType.renderer === "summary-card" ? "selected" : ""}>summary-card</option>
          <option value="metric-card" ${activeType.renderer === "metric-card" ? "selected" : ""}>metric-card</option>
        </select>
      </label>
      <label class="field-label">
        renderDescription
        <textarea class="prompt-input compact-textarea" id="renderDescriptionInput">${escapeHtml(activeType.renderDescription || "")}</textarea>
      </label>
    `;

    elements.renderEditor.querySelector("#rendererSelect")?.addEventListener("change", (event) => {
      activeType.renderer = event.target.value;
      refreshCreationDerivedViews();
    });

    elements.renderEditor.querySelector("#renderDescriptionInput")?.addEventListener("input", (event) => {
      activeType.renderDescription = event.target.value;
      refreshCreationDerivedViews();
    });
  }

  function refreshCreationDerivedViews() {
    const activeType = getActiveWorkingType();
    const activeTemplate = getActiveWorkingTemplate();
    const sourceType = getSourceTypeById(state.activeCardTypeId);
    const isModified = activeType && sourceType ? JSON.stringify(activeType) !== JSON.stringify(sourceType) : true;
    const exportObject = getCurrentTypeExportObject();
    const schemaConfig = getActiveSchemaConfig();
    const fieldCount = schemaConfig ? Object.keys(schemaConfig.fields || {}).length : 0;
    const requiredCount = schemaConfig ? (schemaConfig.required || []).length : 0;

    elements.editorSummaryChips.innerHTML = [
      `<span class="status-chip is-ok">字段数：${fieldCount}</span>`,
      `<span class="status-chip is-ok">必填：${requiredCount}</span>`,
      activeTemplate ? `<span class="status-chip is-ok">方案：${escapeHtml(activeTemplate.id)}</span>` : "",
      `<span class="status-chip ${isModified ? "is-warn" : "is-ok"}">${isModified ? "已修改工作副本" : "与磁盘一致"}</span>`,
    ].filter(Boolean).join("");

    elements.workingCopyOutput.textContent = exportObject ? formatJson(exportObject) : "等待加载 registry…";

    const promptPreview = document.getElementById("promptPreviewOutput");
    if (promptPreview && state.workingRegistry && activeType) {
      promptPreview.textContent = buildPromptText(state.workingRegistry, activeType.id, activeTemplate?.id || "");
    }

    updateValidationScope();
  }

  function renderCreationPanel() {
    renderEditorTypeList();
    renderTypeMetaEditor();
    renderTemplateListPanel();
    renderSharedPromptEditor();
    renderTypePromptEditor();
    renderTemplatePromptEditor();
    renderSchemaEditor();
    renderRenderEditor();
    refreshCreationDerivedViews();
  }

  function syncValidationSelectOptions() {
    if (!state.workingRegistry) {
      return;
    }

    const currentValue = state.validationPreferredCardType;
    const options = [`<option value="auto">自动判断</option>`]
      .concat(
        state.workingRegistry.types.map(
          (item) => `<option value="${escapeHtml(item.id)}">强制 ${escapeHtml(item.id)}</option>`
        )
      )
      .join("");

    elements.cardTypeSelect.innerHTML = options;

    const allowedValues = new Set(["auto", ...state.workingRegistry.types.map((item) => item.id)]);
    state.validationPreferredCardType = allowedValues.has(currentValue)
      ? currentValue
      : state.activeCardTypeId || "auto";
    elements.cardTypeSelect.value = state.validationPreferredCardType;

    const templateOptions = getTemplateOptionsByType(state.validationPreferredCardType === 'auto' ? state.activeCardTypeId : state.validationPreferredCardType);
    elements.templateTypeSelect.innerHTML = ['<option value="">默认方案</option>']
      .concat(templateOptions.map((item) => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.label || item.id)}</option>`))
      .join('');
    const allowedTemplateIds = new Set(["", ...templateOptions.map((item) => item.id)]);
    state.validationPreferredTemplateType = allowedTemplateIds.has(state.validationPreferredTemplateType) ? state.validationPreferredTemplateType : (templateOptions[0]?.id || "");
    elements.templateTypeSelect.value = state.validationPreferredTemplateType;
    updateValidationScope();
  }

  function exportCurrentType() {
    const activeType = getActiveWorkingType();
    if (!activeType || !state.workingRegistry) {
      return;
    }

    const content = JSON.stringify(getCurrentTypeExportObject(), null, 2);
    const blob = new Blob([content], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${activeType.id || "cardtype"}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  function addNewField() {
    const activeType = getActiveWorkingType();
    if (!activeType) {
      return;
    }

    const schemaConfig = getActiveSchemaConfig();
    if (!schemaConfig) {
      return;
    }

    const fieldName = uniqueFieldName("new_field");
    schemaConfig.fields[fieldName] = {
      type: "string",
      maxLength: 90,
      default: "",
      description: "",
    };
    renderSchemaEditor();
    refreshCreationDerivedViews();
  }

  async function loadRegistry() {
    const response = await fetch("/api/cardtype-registry");
    if (!response.ok) {
      throw new Error("无法加载 cardtype registry");
    }
    const data = await response.json();
    state.registrySource = data;
    state.workingRegistry = deepClone(data);
    state.activeCardTypeId = data.types?.[0]?.id || "";
    state.activeTemplateId = data.types?.[0]?.templates?.[0]?.id || "";
    state.validationPreferredCardType = state.activeCardTypeId || "auto";
    state.validationPreferredTemplateType = data.types?.[0]?.templates?.[0]?.id || "";
    renderCreationPanel();
    syncValidationSelectOptions();
  }

  async function loadHealth() {
    try {
      const response = await fetch("/api/health");
      const data = await response.json();
      renderHealth(data);
    } catch (error) {
      elements.configStatus.innerHTML = '<span class="status-chip is-error">代理服务未启动</span>';
      elements.metaList.innerHTML = '<li>请先运行 npm start，再访问本页面。</li>';
    }
  }

  function applyValidationPayload(payload) {
    state.validationSession.parsedCard = payload.parsed_card || null;
    state.validationSession.normalizedCard = payload.normalized_card || null;
    state.validationSession.validation = payload.validation || null;
    state.validationSession.renderMode = payload.render_mode || "normal";
    state.validationSession.registrySource = payload.registry_source || state.validationSession.registrySource;
    elements.parsedOutput.textContent = formatJson(payload.parsed_card || { message: "解析结果为空" });
    elements.normalizedOutput.textContent = formatJson(payload.normalized_card || { message: "归一化结果为空" });
    renderValidation(payload.validation);
    renderCard(payload.normalized_card, payload.render_mode);
    updateValidationScope();
  }

  function applyRequestError(message, details, previewMessage) {
    state.validationSession.status = "error";
    state.validationSession.error = message || "流式请求失败";
    setError(state.validationSession.error);
    if (details) {
      elements.rawOutput.textContent = typeof details === "string" ? details : formatJson(details);
    }
    elements.renderMode.textContent = "请求失败";
    elements.renderMode.className = "render-badge is-fallback";
    elements.previewCard.innerHTML = `<div class="preview-state">${escapeHtml(previewMessage)}</div>`;
    elements.validationChips.innerHTML = '<span class="validation-chip is-error">请求失败</span>';
    elements.validationList.innerHTML = '<li>未完成结构化渲染。</li>';
    state.validationSession.controller = null;
    setGenerating(false);
  }

  async function generateCardStream() {
    const inputText = elements.promptInput.value.trim();

    if (!inputText) {
      setError("请输入文本后再开始验证。");
      return;
    }

    if (!state.workingRegistry) {
      setError("working registry 尚未加载完成。");
      return;
    }

    if (state.validationSession.controller) {
      state.validationSession.controller.abort();
    }

    const controller = new AbortController();
    state.validationSession.controller = controller;
    state.validationSession.status = "streaming";
    setGenerating(true);
    setError("");
    elements.rawOutput.textContent = "等待模型返回...";
    elements.parsedOutput.textContent = "等待解析结果...";
    elements.normalizedOutput.textContent = "等待归一化结果...";
    elements.renderMode.textContent = "流式验证中";
    elements.renderMode.className = "render-badge is-normal";
    elements.streamHint.textContent = "模型正在逐字输出，卡片会同步成型。";
    elements.previewCard.innerHTML = '<div class="preview-state">流式输出中，卡片正在成型…</div>';
    renderValidation(null);
    updateValidationScope();

    try {
      const response = await fetch("/api/generate-card-stream", {
        method: "POST",
        signal: controller.signal,
        headers: {
          Accept: "text/event-stream",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          inputText,
          simulateMode: elements.simulateMode.value,
          preferredCardType: elements.cardTypeSelect.value,
          preferredTemplateType: elements.templateTypeSelect.value,
          workingRegistry: state.workingRegistry,
        }),
      });

      if (!response.ok || !response.body) {
        throw new Error("无法建立流式连接");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";

      const handleEvent = (eventName, payload) => {
        if (eventName === "meta") {
          state.validationSession.registrySource = payload.registry_source || "disk";
          elements.streamHint.textContent = payload.registry_source === "working_copy"
            ? "当前验证基于工作副本。"
            : "当前验证基于磁盘 registry。";
          updateValidationScope();
          return;
        }

        if (eventName === "raw") {
          state.validationSession.rawOutput = payload.raw_output || "";
          elements.rawOutput.textContent = state.validationSession.rawOutput;
          elements.streamHint.textContent = `已流式接收 ${Math.max(state.validationSession.rawOutput.length, 0)} 个字符，卡片正在更新。`;
          renderStreamingCard(state.validationSession.rawOutput);
          return;
        }

        if (eventName === "preview") {
          applyValidationPayload(payload);
          elements.streamHint.textContent = "已经拿到完整结构，可稳定更新正式卡片。";
          return;
        }

        if (eventName === "done") {
          state.validationSession.status = "done";
          elements.rawOutput.textContent = payload.raw_output || state.validationSession.rawOutput || "";
          applyValidationPayload(payload);
          elements.streamHint.textContent = "本次流式验证完成，卡片已稳定渲染。";
          state.validationSession.controller = null;
          setGenerating(false);
          return;
        }

        if (eventName === "error") {
          elements.streamHint.textContent = "本次流式请求失败，请检查接口或配置。";
          applyRequestError(payload.error || "流式请求失败", payload.details, "流式验证失败，未完成结构化渲染。");
        }
      };

      while (true) {
        const { value, done } = await reader.read();
        if (done) {
          break;
        }

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() || "";

        for (const eventBlock of events) {
          const lines = eventBlock.split("\n");
          let eventName = "message";
          const dataLines = [];

          for (const line of lines) {
            if (line.startsWith("event:")) {
              eventName = line.slice(6).trim();
            }
            if (line.startsWith("data:")) {
              dataLines.push(line.slice(5).trim());
            }
          }

          if (!dataLines.length) {
            continue;
          }

          const payload = JSON.parse(dataLines.join("\n"));
          handleEvent(eventName, payload);
        }
      }

      if (state.validationSession.controller) {
        state.validationSession.controller = null;
        setGenerating(false);
      }
    } catch (error) {
      if (error.name === "AbortError") {
        state.validationSession.status = "aborted";
        return;
      }

      applyRequestError(
        error.message || "流式验证失败，请检查模型配置或网络。",
        null,
        "本次流式验证失败，请检查代理服务、接口地址和 API Key。"
      );
    }
  }

  elements.creationTab.addEventListener("click", () => {
    state.appMode = "creation";
    updateModeView();
  });

  elements.validationTab.addEventListener("click", () => {
    state.appMode = "validation";
    updateModeView();
  });

  elements.exportButton.addEventListener("click", exportCurrentType);
  elements.addFieldButton.addEventListener("click", addNewField);
  elements.cardTypeSelect.addEventListener("change", () => {
    state.validationPreferredCardType = elements.cardTypeSelect.value;
    syncValidationSelectOptions();
  });
  elements.templateTypeSelect.addEventListener("change", () => {
    state.validationPreferredTemplateType = elements.templateTypeSelect.value;
    updateValidationScope();
  });
  elements.generateButton.addEventListener("click", generateCardStream);

  elements.promptInput.value = exampleInputs[0].value;
  renderExamples();
  updateModeView();
  resetValidationState();
  loadRegistry().catch((error) => setError(error.message || "registry 加载失败"));
  loadHealth();
});
