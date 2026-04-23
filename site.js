document.addEventListener("DOMContentLoaded", () => {
  document.body.dataset.ready = "true";

  // ── 移动端导航 ──────────────────────────────────────────
  const toggle = document.querySelector("[data-nav-toggle]");
  const nav = document.querySelector("[data-nav]");

  if (toggle && nav) {
    toggle.addEventListener("click", () => {
      const isOpen = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", String(isOpen));
      // 展开后把焦点移入第一个导航链接
      if (isOpen) {
        const firstLink = nav.querySelector("a");
        if (firstLink) firstLink.focus();
      }
    });

    // Escape 关闭导航并还原焦点
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && nav.classList.contains("is-open")) {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
        toggle.focus();
      }
    });
  }

  // ── Switcher（Tab 组件）──────────────────────────────────
  document.querySelectorAll("[data-switcher]").forEach((root) => {
    const buttons = Array.from(root.querySelectorAll("[data-target]"));
    const panels = Array.from(root.querySelectorAll("[data-panel]"));

    if (!buttons.length || !panels.length) return;

    // 设置 ARIA 角色和关联
    const tablist = root.querySelector(".switcher-nav");
    if (tablist) tablist.setAttribute("role", "tablist");

    buttons.forEach((btn) => {
      const target = btn.dataset.target;
      const panelId = `panel-${target}`;
      const tabId = `tab-${target}`;

      btn.setAttribute("role", "tab");
      btn.setAttribute("id", tabId);
      btn.setAttribute("aria-controls", panelId);
      // aria-selected 初始全为 false，由 activate() 更新
      btn.setAttribute("aria-selected", "false");
      btn.setAttribute("tabindex", "-1");
    });

    panels.forEach((panel) => {
      const name = panel.dataset.panel;
      const panelId = `panel-${name}`;
      const tabId = `tab-${name}`;

      panel.setAttribute("role", "tabpanel");
      panel.setAttribute("id", panelId);
      panel.setAttribute("aria-labelledby", tabId);
      panel.setAttribute("tabindex", "0");
    });

    // 激活指定 tab
    const activate = (target, focus = false) => {
      buttons.forEach((btn) => {
        const isActive = btn.dataset.target === target;
        btn.classList.toggle("is-active", isActive);
        btn.setAttribute("aria-selected", String(isActive));
        btn.setAttribute("tabindex", isActive ? "0" : "-1");
        if (isActive && focus) btn.focus();
      });

      panels.forEach((panel) => {
        const isActive = panel.dataset.panel === target;
        panel.classList.toggle("is-active", isActive);
      });
    };

    // 初始激活
    const defaultTarget = root.dataset.default || buttons[0].dataset.target;
    activate(defaultTarget);

    // 点击切换
    buttons.forEach((btn) => {
      btn.addEventListener("click", () => activate(btn.dataset.target, true));
    });

    // 键盘方向键导航（ARIA Tab 模式）
    buttons.forEach((btn) => {
      btn.addEventListener("keydown", (e) => {
        const idx = buttons.indexOf(btn);
        let nextIdx = -1;

        if (e.key === "ArrowRight" || e.key === "ArrowDown") {
          nextIdx = (idx + 1) % buttons.length;
        } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
          nextIdx = (idx - 1 + buttons.length) % buttons.length;
        } else if (e.key === "Home") {
          nextIdx = 0;
        } else if (e.key === "End") {
          nextIdx = buttons.length - 1;
        }

        if (nextIdx >= 0) {
          e.preventDefault();
          activate(buttons[nextIdx].dataset.target, true);
        }
      });
    });
  });
});
