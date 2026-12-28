import type VaultAgentsPlugin from "../../main";
import type { EngineType } from "../../core/types";
import {
  AGENT_ACCENT_COLORS,
  renderAgentIcon,
  renderConduitColorLogo,
} from "../../shared/agentIcons";

const SVG_NS = "http://www.w3.org/2000/svg";
export const PLANETARY_VIEWBOX_W = 360;
export const PLANETARY_VIEWBOX_H = 282;
const CENTER_X = 180;
const CENTER_Y = 142;
const CONDUIT_RING_INSET = 36;

export interface PlanetaryNodePosition {
  deg: number;
  x: number;
  y: number;
  ix: number;
  iy: number;
  rx: string;
  ry: string;
  xPct: number;
  yPct: number;
}

export interface PlanetaryLayout {
  cx: number;
  cy: number;
  nodePct: number;
  nodePxApprox: number;
  nodes: PlanetaryNodePosition[];
}

interface DriftPreset {
  dur: string;
  delay: string;
  dx1: string;
  dy1: string;
  dx2: string;
  dy2: string;
  dx3: string;
  dy3: string;
  rot1: string;
  rot2: string;
}

// Distinct organic drift timings so surrounding harnesses float independently.
const DRIFT_PRESETS: readonly DriftPreset[] = [
  { dur: "6.3s", delay: "-0.8s", dx1: "3.8px", dy1: "-5.2px", dx2: "-2.6px", dy2: "-1.8px", dx3: "-3.8px", dy3: "3.8px", rot1: "2deg", rot2: "-1.5deg" },
  { dur: "7.4s", delay: "-2.9s", dx1: "-4.2px", dy1: "-4.4px", dx2: "2.8px", dy2: "2.6px", dx3: "3.6px", dy3: "-3.0px", rot1: "-2deg", rot2: "1.8deg" },
  { dur: "5.7s", delay: "-4.1s", dx1: "2.8px", dy1: "4.8px", dx2: "-3.4px", dy2: "2.0px", dx3: "-2.2px", dy3: "-4.6px", rot1: "1.6deg", rot2: "-2deg" },
  { dur: "6.9s", delay: "-1.7s", dx1: "-3.2px", dy1: "4.4px", dx2: "4.0px", dy2: "-1.8px", dx3: "2.4px", dy3: "-4.2px", rot1: "-1.8deg", rot2: "1.4deg" },
  { dur: "7.9s", delay: "-5.3s", dx1: "4.2px", dy1: "-3.0px", dx2: "-1.8px", dy2: "4.6px", dx3: "-3.6px", dy3: "-2.2px", rot1: "1.4deg", rot2: "-1.8deg" },
  { dur: "6.1s", delay: "-3.4s", dx1: "-3.4px", dy1: "-4.8px", dx2: "3.0px", dy2: "3.2px", dx3: "3.2px", dy3: "-2.8px", rot1: "-1.5deg", rot2: "1.5deg" },
  { dur: "7.1s", delay: "-0.4s", dx1: "3.2px", dy1: "4.2px", dx2: "-3.8px", dy2: "-2.6px", dx3: "1.8px", dy3: "-4.6px", rot1: "2.1deg", rot2: "-1.4deg" },
  { dur: "6.6s", delay: "-4.8s", dx1: "-3.8px", dy1: "3.0px", dx2: "2.2px", dy2: "-4.6px", dx3: "3.5px", dy3: "2.6px", rot1: "-1.6deg", rot2: "2deg" },
];

const RADIUS_VARIANCE = [0, 4, -3, 4, -2, 3, -3, 2];

/**
 * Compute symmetrical radial planet coordinates around the central Conduit mark,
 * keeping an open 6-o'clock corridor at 90 deg for the downward flow into the composer.
 * Scales automatically for any number of registered CLI harnesses (1..10+).
 */
export function computePlanetaryLayout(count: number): PlanetaryLayout {
  const safeCount = Math.max(0, count);
  const baseR = safeCount <= 6 ? 108 : safeCount === 7 ? 111 : 114;
  const nodePct = safeCount <= 6 ? 13.8 : safeCount === 7 ? 13.0 : 12.2;
  const nodePxApprox = (nodePct / 100) * PLANETARY_VIEWBOX_W;
  const span = safeCount <= 1 ? 0 : Math.min(282, 170 + safeCount * 16);
  const startDeg = 270 - span / 2;
  const step = safeCount > 1 ? span / (safeCount - 1) : 0;

  const nodes: PlanetaryNodePosition[] = [];
  for (let i = 0; i < safeCount; i++) {
    const deg = startDeg + i * step;
    const rad = (deg * Math.PI) / 180;
    const r = baseR + (RADIUS_VARIANCE[i % RADIUS_VARIANCE.length] ?? 0);
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const x = CENTER_X + r * cos;
    const y = CENTER_Y + r * sin;
    const ix = CENTER_X + CONDUIT_RING_INSET * cos;
    const iy = CENTER_Y + CONDUIT_RING_INSET * sin;
    nodes.push({
      deg,
      x,
      y,
      ix,
      iy,
      rx: `${(-cos * 3.5).toFixed(2)}px`,
      ry: `${(-sin * 3.5).toFixed(2)}px`,
      xPct: (x / PLANETARY_VIEWBOX_W) * 100,
      yPct: (y / PLANETARY_VIEWBOX_H) * 100,
    });
  }

  return { cx: CENTER_X, cy: CENTER_Y, nodePct, nodePxApprox, nodes };
}

export function resolveAgentAccent(engineId: string): string {
  return AGENT_ACCENT_COLORS[engineId] || "var(--interactive-accent)";
}

export interface WelcomeHubCallbacks {
  onSelectEngine: (engine: EngineType) => void;
}

interface PlanetRefs {
  engineId: EngineType;
  anchorEl: HTMLElement;
  btnEl: HTMLButtonElement;
  spokeBaseEl: SVGPathElement;
  spokePulseEl: SVGPathElement;
}

/**
 * Interactive planetary empty-chat hub connecting all registered CLI harnesses
 * around the central Conduit mark and down toward the unified chat composer.
 */
export class WelcomeHub {
  readonly rootEl: HTMLElement;
  private readonly plugin: VaultAgentsPlugin;
  private readonly callbacks: WelcomeHubCallbacks;
  private readonly planets: PlanetRefs[] = [];
  private readonly agentNameEl: HTMLElement;
  private readonly providerCount: number;

  constructor(
    parentEl: HTMLElement,
    plugin: VaultAgentsPlugin,
    activeEngine: EngineType,
    callbacks: WelcomeHubCallbacks
  ) {
    this.plugin = plugin;
    this.callbacks = callbacks;

    const providers = plugin.registry.getAll();
    this.providerCount = providers.length;
    const layout = computePlanetaryLayout(providers.length);

    this.rootEl = parentEl.createDiv({
      cls: "opencode-welcome va-welcome-card is-entering",
    });

    // Full-bleed banner-style architectural backdrop (dot grid + breathing ambient glow)
    const backdropEl = this.rootEl.createDiv({
      cls: "va-welcome-backdrop",
      attr: { "aria-hidden": "true" },
    });
    backdropEl.createDiv({ cls: "va-welcome-dots" });
    backdropEl.createDiv({ cls: "va-welcome-ambient" });

    const stageEl = this.rootEl.createDiv({ cls: "va-radial-stage" });

    // Edge-to-edge 3-to-1 architectural banner traces locked vertically to Conduit's center
    const bannerSvg = document.createElementNS(SVG_NS, "svg");
    bannerSvg.setAttribute("viewBox", "0 0 960 220");
    bannerSvg.setAttribute("fill", "none");
    bannerSvg.setAttribute("aria-hidden", "true");
    bannerSvg.classList.add("va-banner-traces-svg");
    stageEl.appendChild(bannerSvg);

    const bannerInPaths = [
      "M 0 58 L 286 58 L 312 96 L 440 96",
      "M 0 110 L 434 110",
      "M 0 162 L 286 162 L 312 124 L 440 124",
    ];
    for (let i = 0; i < bannerInPaths.length; i++) {
      const baseLine = document.createElementNS(SVG_NS, "path");
      baseLine.setAttribute("d", bannerInPaths[i]);
      baseLine.classList.add("va-banner-trace-base");
      if (i === 1) baseLine.classList.add("is-mid");
      bannerSvg.appendChild(baseLine);

      const pulseLine = document.createElementNS(SVG_NS, "path");
      pulseLine.setAttribute("d", bannerInPaths[i]);
      pulseLine.setAttribute("pathLength", "100");
      pulseLine.classList.add("va-banner-trace-pulse", `va-bt-in-${i + 1}`);
      bannerSvg.appendChild(pulseLine);
    }

    const bannerOutBase = document.createElementNS(SVG_NS, "path");
    bannerOutBase.setAttribute("d", "M 526 110 L 960 110");
    bannerOutBase.classList.add("va-banner-trace-base", "is-out");
    bannerSvg.appendChild(bannerOutBase);

    const bannerOutPulse = document.createElementNS(SVG_NS, "path");
    bannerOutPulse.setAttribute("d", "M 526 110 L 960 110");
    bannerOutPulse.setAttribute("pathLength", "100");
    bannerOutPulse.classList.add("va-banner-trace-pulse", "va-bt-out");
    bannerSvg.appendChild(bannerOutPulse);

    for (const [nx, ny] of [
      [283.5, 55.5],
      [283.5, 159.5],
      [626, 107.5],
      [748, 107.5],
    ]) {
      const node = document.createElementNS(SVG_NS, "rect");
      node.setAttribute("x", String(nx));
      node.setAttribute("y", String(ny));
      node.setAttribute("width", "5");
      node.setAttribute("height", "5");
      node.classList.add("va-banner-node");
      bannerSvg.appendChild(node);
    }

    // SVG layer: active-only planetary spoke + downward output stream toward title
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute(
      "viewBox",
      `0 0 ${PLANETARY_VIEWBOX_W} ${PLANETARY_VIEWBOX_H}`
    );
    svg.setAttribute("fill", "none");
    svg.setAttribute("aria-hidden", "true");
    svg.classList.add("va-radial-svg");
    stageEl.appendChild(svg);

    const spokeBaseEls: SVGPathElement[] = [];
    const spokePulseEls: SVGPathElement[] = [];

    for (let i = 0; i < providers.length; i++) {
      const provider = providers[i];
      const pos = layout.nodes[i];
      const accent = resolveAgentAccent(provider.id);
      const d = `M ${pos.x.toFixed(2)} ${pos.y.toFixed(2)} L ${pos.ix.toFixed(2)} ${pos.iy.toFixed(2)}`;

      const base = document.createElementNS(SVG_NS, "path");
      base.setAttribute("d", d);
      base.classList.add("va-spoke-base");
      base.style.setProperty("--va-agent-accent", accent);
      svg.appendChild(base);
      spokeBaseEls.push(base);

      const pulse = document.createElementNS(SVG_NS, "path");
      pulse.setAttribute("d", d);
      pulse.setAttribute("pathLength", "100");
      pulse.classList.add("va-spoke-pulse");
      pulse.style.setProperty("--va-agent-accent", accent);
      svg.appendChild(pulse);
      spokePulseEls.push(pulse);
    }

    // 6-o'clock output stream from Conduit down to the title/composer
    const outBase = document.createElementNS(SVG_NS, "path");
    outBase.setAttribute("d", "M 180 184 L 180 278");
    outBase.classList.add("va-out-base");
    svg.appendChild(outBase);

    const outPulse = document.createElementNS(SVG_NS, "path");
    outPulse.setAttribute("d", "M 180 184 L 180 278");
    outPulse.setAttribute("pathLength", "100");
    outPulse.classList.add("va-out-pulse");
    svg.appendChild(outPulse);

    // Central hero Conduit mark
    const centerEl = stageEl.createDiv({ cls: "va-hub-center" });
    const centerFloatEl = centerEl.createDiv({ cls: "va-hub-center-float" });
    renderConduitColorLogo(centerFloatEl, { animated: true });

    // Orbiting harness planet buttons
    for (let i = 0; i < providers.length; i++) {
      const provider = providers[i];
      const pos = layout.nodes[i];
      const drift = DRIFT_PRESETS[i % DRIFT_PRESETS.length];
      const accent = resolveAgentAccent(provider.id);

      const anchorEl = stageEl.createDiv({ cls: "va-planet-anchor" });
      anchorEl.style.setProperty("--va-x-pct", `${pos.xPct.toFixed(2)}%`);
      anchorEl.style.setProperty("--va-y-pct", `${pos.yPct.toFixed(2)}%`);
      anchorEl.style.setProperty("--va-node-pct", `${layout.nodePct}%`);
      anchorEl.style.setProperty("--va-drift-dur", drift.dur);
      anchorEl.style.setProperty("--va-drift-delay", drift.delay);
      anchorEl.style.setProperty("--va-dx1", drift.dx1);
      anchorEl.style.setProperty("--va-dy1", drift.dy1);
      anchorEl.style.setProperty("--va-dx2", drift.dx2);
      anchorEl.style.setProperty("--va-dy2", drift.dy2);
      anchorEl.style.setProperty("--va-dx3", drift.dx3);
      anchorEl.style.setProperty("--va-dy3", drift.dy3);
      anchorEl.style.setProperty("--va-rot1", drift.rot1);
      anchorEl.style.setProperty("--va-rot2", drift.rot2);
      anchorEl.style.setProperty("--va-rx", pos.rx);
      anchorEl.style.setProperty("--va-ry", pos.ry);

      const floatEl = anchorEl.createDiv({ cls: "va-planet-float" });
      const btnEl = floatEl.createEl("button", {
        cls: "va-hub-agent-btn",
        attr: { type: "button" },
      });
      btnEl.style.setProperty("--va-agent-accent", accent);
      renderAgentIcon(btnEl, provider.descriptor.icon || "bot");

      const spokeBaseEl = spokeBaseEls[i];
      const spokePulseEl = spokePulseEls[i];

      btnEl.addEventListener("click", () => {
        this.callbacks.onSelectEngine(provider.id);
      });
      btnEl.addEventListener("mouseenter", () => {
        spokeBaseEl.classList.add("is-preview");
      });
      btnEl.addEventListener("mouseleave", () => {
        spokeBaseEl.classList.remove("is-preview");
      });

      this.planets.push({
        engineId: provider.id,
        anchorEl,
        btnEl,
        spokeBaseEl,
        spokePulseEl,
      });
    }

    // Minimal uncluttered header: Conduit + subtle active harness indicator
    const metaEl = this.rootEl.createDiv({ cls: "va-welcome-meta" });
    metaEl.createDiv({ text: "Conduit", cls: "va-welcome-title" });

    const agentLine = metaEl.createDiv({ cls: "va-welcome-agent-line" });
    agentLine.createSpan({ cls: "va-welcome-agent-dot" });
    agentLine.createSpan({ text: plugin.t("Ready with") });
    this.agentNameEl = agentLine.createSpan({ cls: "va-welcome-agent-name" });

    this.syncState(activeEngine);
  }

  get registeredCount(): number {
    return this.providerCount;
  }

  /** Smoothly synchronize active harness, beam color, availability, and label in place. */
  syncState(activeEngine: EngineType): void {
    const accent = resolveAgentAccent(activeEngine);
    this.rootEl.style.setProperty("--va-hub-accent", accent);

    for (const p of this.planets) {
      const provider = this.plugin.registry.get(p.engineId);
      const isActive = p.engineId === activeEngine;
      const available = provider?.isAvailable ? provider.isAvailable() : true;
      const name = this.plugin.t(
        provider?.descriptor.shortName || p.engineId
      );

      p.anchorEl.toggleClass("is-active", isActive);
      p.btnEl.toggleClass("is-active", isActive);
      p.btnEl.toggleClass("is-unavailable", !available);
      p.btnEl.setAttribute("aria-pressed", String(isActive));

      const tooltip = available
        ? `${this.plugin.t("AI Engine")}: ${name}`
        : `${name} — ${this.plugin.t("CLI not found on PATH (configure in Settings)")}`;
      p.btnEl.setAttribute("title", tooltip);
      p.btnEl.setAttribute("aria-label", tooltip);

      p.spokeBaseEl.classList.toggle("is-active", isActive);
      p.spokePulseEl.classList.toggle("is-active", isActive);
    }

    const activeProvider = this.plugin.registry.get(activeEngine);
    const shortName = this.plugin.t(
      activeProvider?.descriptor.shortName || activeEngine
    );
    this.agentNameEl.setText(shortName);
  }

  destroy(): void {
    this.rootEl.remove();
  }
}
