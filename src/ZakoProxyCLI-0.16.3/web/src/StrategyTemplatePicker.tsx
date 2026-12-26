import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { Check, ChevronDown, SlidersHorizontal, Sparkles, Wand2 } from "lucide-react";
import type { StrategyTemplatesResponse } from "./api";

type PickerItem = {
  value: string | null;
  section: "auto" | "template" | "source";
  name: string;
  detail: string;
};

const SECTIONS = [
  { key: "auto", label: "自动识别" },
  { key: "template", label: "冷咖啡模板" },
  { key: "source", label: "其他内置策略" },
] as const;

export function StrategyTemplatePicker({
  model,
  value,
  autoLabel,
  catalog,
  disabled = false,
  onChange,
}: {
  model: string;
  value: string | null;
  autoLabel: string | null;
  catalog?: StrategyTemplatesResponse;
  disabled?: boolean;
  onChange: (spec: string | null) => void;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const search = useRef({ text: "", time: 0 });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const items = useMemo<PickerItem[]>(() => {
    const list: PickerItem[] = [
      {
        value: null,
        section: "auto",
        name: "自动匹配（默认）",
        detail: autoLabel ? `自动：${autoLabel}` : "此模型暂无自动匹配，请从下方选择模板",
      },
    ];
    for (const template of catalog?.templates ?? []) {
      list.push({
        value: `template:${template.id}`,
        section: "template",
        name: template.name,
        detail: `模板 ID：${template.id}`,
      });
    }
    for (const source of catalog?.sources ?? []) {
      list.push({
        value: `source:${source.id}`,
        section: "source",
        name: source.name,
        detail: `来源：${source.source_name}`,
      });
    }
    return list;
  }, [autoLabel, catalog]);

  const selected = items.find((item) => item.value === value);
  const hasChoices = (catalog?.templates.length ?? 0) > 0 || (catalog?.sources.length ?? 0) > 0;
  const unavailable = disabled || !hasChoices;

  function positionMenu() {
    const button = trigger.current;
    const popup = menu.current;
    if (!button || !popup) return;
    const rect = button.getBoundingClientRect();
    const viewport = window.visualViewport;
    const viewTop = viewport?.offsetTop ?? 0;
    const viewLeft = viewport?.offsetLeft ?? 0;
    const viewHeight = viewport?.height ?? window.innerHeight;
    const viewWidth = viewport?.width ?? window.innerWidth;
    const below = viewTop + viewHeight - rect.bottom - 14;
    const above = rect.top - viewTop - 14;
    const desiredHeight = Math.min(360, items.length * 48 + SECTIONS.length * 36 + 16);
    const upward = below < desiredHeight && above > below;
    const height = Math.min(desiredHeight, Math.max(120, upward ? above : below));
    const width = Math.min(Math.max(rect.width, 300), viewWidth - 24);
    popup.style.width = `${width}px`;
    popup.style.maxHeight = `${height}px`;
    popup.style.left = `${Math.max(viewLeft + 12, Math.min(rect.left, viewLeft + viewWidth - width - 12))}px`;
    popup.style.top = `${upward ? Math.max(viewTop + 12, rect.top - height - 6) : rect.bottom + 6}px`;
  }

  function close() {
    menu.current?.hidePopover();
    setOpen(false);
  }

  function show(index = Math.max(0, items.findIndex((item) => item.value === value))) {
    if (unavailable) return;
    setActive(index);
    positionMenu();
    menu.current?.showPopover();
    setOpen(true);
  }

  function choose(index: number) {
    const item = items[index];
    if (!item) return;
    onChange(item.value);
    close();
    trigger.current?.focus();
  }

  useEffect(() => {
    if (!open) return;
    const reposition = () => positionMenu();
    reposition();
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    window.visualViewport?.addEventListener("resize", reposition);
    window.visualViewport?.addEventListener("scroll", reposition);
    return () => {
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
      window.visualViewport?.removeEventListener("resize", reposition);
      window.visualViewport?.removeEventListener("scroll", reposition);
    };
  }, [open, items.length]);

  useEffect(() => {
    if (open) menu.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  useEffect(() => {
    if (unavailable && open) close();
  }, [unavailable, open]);

  useEffect(() => {
    if (active >= items.length) setActive(Math.max(0, items.length - 1));
  }, [active, items.length]);

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (unavailable) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) show();
      else setActive((index) => (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length);
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      const index = event.key === "Home" ? 0 : items.length - 1;
      if (!open) show(index);
      else setActive(index);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (open) choose(active);
      else show();
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (event.key === "Tab") {
      close();
    } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const now = Date.now();
      const text = (now - search.current.time < 700 ? search.current.text : "") + event.key.toLocaleLowerCase();
      search.current = { text, time: now };
      const index = items.findIndex((item) => item.name.toLocaleLowerCase().includes(text));
      if (index >= 0) {
        event.preventDefault();
        if (open) setActive(index);
        else show(index);
      }
    }
  }

  const buttonLabel = value
    ? (selected?.name.replace(/^冷咖啡 · /, "") ?? value)
    : "指定模板";

  return (
    <span className="profile-template-picker">
      <button
        id={`${id}-trigger`}
        ref={trigger}
        type="button"
        className={`profile-template-trigger${value ? " is-manual" : ""}${open ? " is-open" : ""}`}
        role="combobox"
        aria-label={`为模型 ${model} 指定策略模板`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open && items[active] ? `${id}-option-${active}` : undefined}
        disabled={unavailable}
        title={value ? `当前手动指定：${selected?.name ?? value}` : "点击手动指定此模型使用的模板"}
        onKeyDown={onKeyDown}
        onClick={() => (open ? close() : show())}
      >
        <SlidersHorizontal size={13} aria-hidden="true" />
        <span>{buttonLabel}</span>
        <ChevronDown size={13} className="profile-template-chevron" aria-hidden="true" />
      </button>
      <div
        ref={menu}
        id={`${id}-list`}
        className="group-select-menu profile-template-menu"
        popover="auto"
        role="listbox"
        aria-label={`为 ${model} 选择策略模板`}
        onToggle={(event) => setOpen(event.currentTarget.matches(":popover-open"))}
      >
        {SECTIONS.map((section) => {
          const groupItems = items.flatMap((item, index) => (item.section === section.key ? [{ item, index }] : []));
          if (!groupItems.length) return null;
          return (
            <div key={section.key} className="profile-template-group" role="group" aria-label={section.label}>
              <div className="group-select-heading" aria-hidden="true">
                {section.label}<span>{groupItems.length} 项</span>
              </div>
              {groupItems.map(({ item, index }) => (
                <div
                  id={`${id}-option-${index}`}
                  key={item.value ?? "auto"}
                  role="option"
                  aria-selected={item.value === value}
                  data-index={index}
                  className={`group-select-option profile-template-option${index === active ? " is-active" : ""}`}
                  onPointerMove={() => setActive(index)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(index)}
                >
                  {item.section === "auto"
                    ? <Wand2 size={14} aria-hidden="true" />
                    : <Sparkles size={14} aria-hidden="true" />}
                  <span className="profile-template-option-text">
                    <strong title={item.name}>{item.name}</strong>
                    <small>{item.detail}</small>
                  </span>
                  {item.value === value && <Check size={15} strokeWidth={2.3} aria-hidden="true" />}
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </span>
  );
}
