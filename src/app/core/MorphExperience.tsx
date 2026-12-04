/**
 * Framework-level renderer of the engine: ProductModel + mode → ExperienceConfig + content →
 * one of two structurally different layouts. Controlled: the host owns product and mode.
 *
 * The journey is Choose → Explore → Understand. The page keeps what is needed to explore and
 * choose (the layout's main sections); every other section the engine composes lives in the
 * "Détails techniques" drawer. The MORPH Guide drives both through guide commands.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import {
  buildContent,
  resolveExperience,
  type ContentMode,
  type ExperienceKind,
  type GuideAction,
  type ProductModel,
  type SectionId,
  type SectionPlan,
} from '../../client';
import { DetailsDrawer, type DetailsRequest } from '../components/DetailsDrawer';
import { Guide } from '../components/Guide';
import { sectionBody } from '../components/renderSection';
import { SettingsMenu } from '../components/SettingsMenu';
import { EssentialLayout } from '../essential/EssentialLayout';
import { PerformanceLayout } from '../performance/PerformanceLayout';
import { flash, GuideCommandProvider, type GuideCommand } from './guideBus';
import { useMorph } from './MorphContext';
import { TEXT_SCALE_FACTOR, useReadingPreferences } from './preferences';

export interface ExperienceState {
  readonly variantId: string;
  readonly sizes: readonly string[];
}

export interface MorphExperienceProps {
  readonly product: ProductModel;
  readonly mode: ContentMode;
  /** Force an experience (the engine still reports its own decision). */
  readonly kind?: ExperienceKind;
  /** Reference time for offer expiry (injected for deterministic tests). */
  readonly now?: Date;
}

/** Sections shown on the page itself, per experience; the rest goes to the details drawer. */
export const MAIN_SECTIONS: Readonly<Record<ExperienceKind, ReadonlySet<SectionId>>> = {
  essential: new Set(['hero', 'variant-picker', 'fit-finder', 'size-finder', 'benefits']),
  performance: new Set(['hero', 'anatomy', 'key-figures', 'size-finder']),
};

/** Events between the standalone header (journey, "Comprendre") and the experience. */
export const OPEN_DETAILS_EVENT = 'morph:open-details';
export const DETAILS_STATE_EVENT = 'morph:details-state';

export function MorphExperience(props: MorphExperienceProps) {
  // A new product starts fresh (variant, sizes); the switch itself is shown by the view transition.
  return <ExperienceInner key={props.product.id} {...props} />;
}

function ExperienceInner({ product, mode, kind, now }: MorphExperienceProps) {
  const { embedded } = useMorph();
  const config = useMemo(() => resolveExperience(product, { mode, kind }), [product, mode, kind]);
  const content = useMemo(() => buildContent(product, mode), [product, mode]);
  const [prefs, setPrefs] = useReadingPreferences();
  const firstVariant = product.variants.find((v) => v.selectable) ?? product.variants[0];
  const [state, setState] = useState<ExperienceState>({ variantId: firstVariant?.modelId ?? '', sizes: [] });
  const referenceTime = useMemo(() => now ?? new Date(), [now]);
  const [command, setCommand] = useState<GuideCommand | null>(null);
  const [details, setDetails] = useState<{ open: boolean; request: DetailsRequest | null }>({ open: false, request: null });
  const [slot, setSlot] = useState<HTMLElement | null>(null);

  // Standalone, the settings live in the site header; embedded, at the top of the product.
  useLayoutEffect(() => {
    setSlot(embedded ? null : document.getElementById('morph-header-tools'));
  }, [embedded]);

  const openDetails = useCallback((section?: SectionId) => {
    setDetails((d) => ({ open: true, request: { section, nonce: (d.request?.nonce ?? 0) + 1 } }));
  }, []);

  useEffect(() => {
    const onOpen = (event: Event) => openDetails((event as CustomEvent<{ section?: SectionId } | undefined>).detail?.section);
    window.addEventListener(OPEN_DETAILS_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_DETAILS_EVENT, onOpen);
  }, [openDetails]);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent(DETAILS_STATE_EVENT, { detail: { open: details.open } }));
  }, [details.open]);
  useEffect(() => () => void window.dispatchEvent(new CustomEvent(DETAILS_STATE_EVENT, { detail: { open: false } })), []);

  const style = {
    '--morph-text-scale': TEXT_SCALE_FACTOR[prefs.textScale],
    '--morph-leading-boost': prefs.airy ? 0.25 : 0,
    ...(config.theme.accent ? { '--morph-product-accent': config.theme.accent.hex } : {}),
  } as CSSProperties;

  const layoutProps: LayoutProps = {
    product,
    config,
    content,
    state,
    now: referenceTime,
    onVariant: (variantId: string) => setState({ variantId, sizes: [] }),
    onSizes: (sizes: readonly string[]) => setState((s) => ({ ...s, sizes })),
    drawerSections: [],
    openDetails,
  };
  const main = MAIN_SECTIONS[config.kind];
  const drawerSections = config.layout.sections.filter((s) => !main.has(s.id) && sectionBody(s.id, layoutProps) !== null);
  const props = { ...layoutProps, drawerSections };

  /** Runs what the guide asked for: tools react to the command, page-level actions run here. */
  function onGuideAction(action: GuideAction) {
    setCommand((c) => ({ action, nonce: (c?.nonce ?? 0) + 1 }));
    if (action.kind === 'variant') {
      setState({ variantId: action.modelId, sizes: [] });
      requestAnimationFrame(() => flash(document.querySelector('[data-section="variant-picker"]')));
    } else if (action.kind === 'benefit') {
      const item = document.querySelector<HTMLElement>(`[data-section="benefits"] [data-benefit="${action.index}"]`);
      const more = item?.closest('details');
      if (more) more.open = true;
      flash(item);
    } else if (action.kind === 'section') {
      if (main.has(action.section)) flash(document.querySelector(`[data-section="${action.section}"]`), 'start');
      else openDetails(action.section);
    }
  }

  const settings = <SettingsMenu mode={mode} prefs={prefs} onPrefs={setPrefs} audioScript={content.audioScript} productKey={product.id} />;

  return (
    <GuideCommandProvider value={command}>
      <div
        className={`morph-experience morph--${config.kind} morph-mode--${mode} ${prefs.airy ? 'is-airy' : ''}`}
        style={style}
        data-experience={config.kind}
        data-mode={mode}
        data-on-accent={config.theme.onAccent}
      >
        {slot ? createPortal(settings, slot) : embedded ? <div className="experience-tools">{settings}</div> : null}
        {config.kind === 'essential' ? <EssentialLayout {...props} /> : <PerformanceLayout {...props} />}
        <DetailsDrawer
          open={details.open}
          request={details.request}
          sections={drawerSections}
          layout={props}
          onClose={() => setDetails((d) => ({ ...d, open: false }))}
        />
        <Guide product={product} content={content} config={config} onAction={onGuideAction} />
      </div>
    </GuideCommandProvider>
  );
}

export type LayoutProps = {
  readonly product: ProductModel;
  readonly config: ReturnType<typeof resolveExperience>;
  readonly content: ReturnType<typeof buildContent>;
  readonly state: ExperienceState;
  readonly now: Date;
  readonly onVariant: (variantId: string) => void;
  readonly onSizes: (sizes: readonly string[]) => void;
  /** Sections kept in the "Détails techniques" drawer (engine order). */
  readonly drawerSections: readonly SectionPlan[];
  readonly openDetails: (section?: SectionId) => void;
};
