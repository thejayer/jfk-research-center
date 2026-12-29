"use client";

import type { ReactNode } from "react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  PLAZA_VIEWS,
  type PlazaCameraActions,
  type PlazaView,
} from "./plaza-1963-views";
import type { DealeyPlazaWitness } from "@/lib/api-types";
import { DEFAULT_MUZZLE_VELOCITY_FPS } from "@/lib/constants";
import {
  BRIDGE_BASELINE_FIT,
  CE884_DISPUTES,
  CE884_NOT_PROOF,
  CE902,
  RIFLE_BASELINE_FIT,
  SHANEYFELT_DISTANCE_TO_STATION_C_FEET,
  STATION_C,
  STATION_C_BASELINE,
  SURVEY_HONEST_TOLERANCE_FEET,
  SURVEY_WINDOW_ORIGIN,
  ce884BridgeRangeResiduals,
  ce884RifleRangeResiduals,
  checkCe902Z313,
  formatDms,
  impliedWindowElevationStats,
  placedFramesVsScene,
  positionADiscrepancyCopy,
  CE902_Z313_REPEAT_LABEL,
  POSITION_A_PLACEMENT_SENTENCE,
  SCENE_ELM_OFFSET_NOTE,
} from "@/lib/dealey-plaza-survey";
import type { HistoricalWitnessStatus } from "@/lib/api-client";
import {
  HISTORICAL_DEALEY_IMAGE,
  HISTORICAL_MAP_CALIBRATION,
  projectWitnessToHistoricalImage,
} from "@/lib/historical-map-overlay";
import { decideHistoricalOverlayPaint } from "@/lib/historical-overlay-paint";
import {
  TRAJECTORY_FRAME_MARKS,
  buildTrajectoryFrameSample,
  buildTrajectorySourceTrail,
  type TrajectoryFrameMark,
  type TrajectoryFrameSample,
  type TrajectorySourceTrailItem,
} from "@/lib/trajectory-evidence";
import {
  TRAJECTORY_PRESETS,
  type TrajectoryPreset,
} from "@/lib/trajectory-presets";
import type { ComparisonRay } from "@/lib/trajectory-hypotheses";
import {
  buildTrajectoryPlanBounds,
  compareTrajectoryToPlanePoint,
  formatDegrees,
  formatFeet,
  projectTrajectoryPlanPoint,
  solveTrajectory,
  type TrajectoryPlanePointComparison,
  type TrajectoryPoint,
} from "@/lib/trajectory";
import styles from "./trajectory-sandbox.module.css";

function PlazaSceneSkeleton() {
  return (
    <div className={styles.sceneSkeleton}>
      <span className={styles.sceneLoadingStatus} role="status">
        Loading 1963 Dealey Plaza reconstruction
      </span>
    </div>
  );
}

const PlazaScene = dynamic(() => import("./plaza-scene"), {
  ssr: false,
  loading: PlazaSceneSkeleton,
});

const CrossfirePanel = dynamic(() => import("./crossfire-panel"), {
  ssr: false,
  loading: () => (
    <section
      className={styles.crossfireSkeleton}
      aria-label="Hypothesized shooter positions"
    >
      <span className={styles.panelNote}>
        Loading hypothesized shooter positions…
      </span>
    </section>
  ),
});

type ControlSpec = {
  key: keyof TrajectoryPoint;
  label: string;
  min: number;
  max: number;
  step?: number;
};

// Matches HYPOTHESIS_ORIGIN_BOUNDS in lib/trajectory-hypotheses.ts without
// pulling that module into this route's First Load JS bundle.
const ORIGIN_CONTROLS: ControlSpec[] = [
  { key: "x", label: "Origin east/west", min: -170, max: 260 },
  { key: "y", label: "Origin height", min: -30, max: 115 },
  { key: "z", label: "Origin north/south", min: -520, max: 100 },
];

const TARGET_CONTROLS: ControlSpec[] = [
  { key: "x", label: "Target east/west", min: -20, max: 120 },
  { key: "y", label: "Target height", min: -20, max: 20 },
  { key: "z", label: "Target north/south", min: -220, max: 20 },
];

const FALLBACK_POINT: TrajectoryPoint = { x: 0, y: 0, z: 0 };
const FALLBACK_PRESET: TrajectoryPreset = {
  id: "manual",
  name: "Manual scenario",
  summary: "Fallback manual scenario used when no configured presets are available.",
  origin: FALLBACK_POINT,
  target: FALLBACK_POINT,
  uncertaintyDegrees: 1,
  sources: [],
};

const PLAN_VIEW_WIDTH = 620;
const PLAN_VIEW_HEIGHT = 260;
const PLAN_VIEW_PADDING = 24;
const PLAN_LANDMARK_POINTS: TrajectoryPoint[] = [
  { x: -86, y: 0, z: 10 },
  { x: -58, y: 0, z: 42 },
  { x: 78, y: 0, z: -84 },
  { x: 50, y: 0, z: 24 },
];

type TrajectorySandboxProps = {
  historicalWitnesses: DealeyPlazaWitness[];
  historicalWitnessStatus: HistoricalWitnessStatus;
};

export function TrajectorySandbox({
  historicalWitnesses,
  historicalWitnessStatus,
}: TrajectorySandboxProps) {
  const frameSelectorLabelId = useId();
  const cameraActions = useRef<PlazaCameraActions | null>(null);
  const [view, setView] = useState<PlazaView>("overview");
  useEffect(() => {
    const url = new URL(window.location.href);
    const requested = url.searchParams.get("view");
    const canonical = requested === "pedestal" ? "zapruder"
      : requested === "pergola" ? "knoll" : requested;
    if (canonical && Object.prototype.hasOwnProperty.call(PLAZA_VIEWS, canonical)) {
      setView(canonical as PlazaView);
      if (canonical !== requested) {
        url.searchParams.set("view", canonical);
        window.history.replaceState(window.history.state, "", url);
      }
    }
    const requestedPreset = url.searchParams.get("preset");
    if (requestedPreset) {
      const matched = TRAJECTORY_PRESETS.find(
        (candidate) => candidate.id === requestedPreset,
      );
      if (matched) {
        setLoadedHypothesis(null);
        setActivePresetId(matched.id);
        setOrigin(matched.origin);
        setTarget(matched.target);
        setUncertaintyDegrees(matched.uncertaintyDegrees);
        setActiveFrameSample(null);
      }
    }
  }, []);

  const changeView = (next: PlazaView) => {
    setView(next);
    const url = new URL(window.location.href);
    if (url.searchParams.get("view") !== next) {
      url.searchParams.set("view", next);
      window.history.replaceState(window.history.state, "", url);
    }
    cameraActions.current?.view(next);
  };

  const [lowPower, setLowPower] = useState(false);
  const [sceneError, setSceneError] = useState(false);
  const [showRay, setShowRay] = useState(false);
  const [showLabels, setShowLabels] = useState(true);
  const [comparisonRays, setComparisonRays] = useState<ComparisonRay[]>([]);
  const [loadedHypothesis, setLoadedHypothesis] = useState<{
    id: string;
    name: string;
    summary: string;
    attribution: string;
  } | null>(null);
  const initialPreset = TRAJECTORY_PRESETS[0] ?? null;
  const initialFrame =
    TRAJECTORY_FRAME_MARKS.find((mark) => mark.frame === 225) ??
    TRAJECTORY_FRAME_MARKS[0] ??
    null;
  const initialFrameSample = initialFrame
    ? buildTrajectoryFrameSample(initialFrame.frame)
    : null;
  const [activePresetId, setActivePresetId] = useState(
    initialPreset?.id ?? "",
  );
  const [activeFrameSample, setActiveFrameSample] =
    useState<TrajectoryFrameSample | null>(
      initialFrameSample,
    );
  const [frameScrubberValue, setFrameScrubberValue] = useState(
    initialFrameSample?.frame ?? initialFrame?.frame ?? 0,
  );
  const [origin, setOrigin] = useState(
    initialPreset?.origin ?? FALLBACK_POINT,
  );
  const [target, setTarget] = useState(
    initialFrameSample?.target ??
      initialFrame?.target ??
      initialPreset?.target ??
      FALLBACK_POINT,
  );
  const [uncertaintyDegrees, setUncertaintyDegrees] = useState(
    initialFrameSample?.uncertaintyDegrees ??
      initialFrame?.uncertaintyDegrees ??
      initialPreset?.uncertaintyDegrees ??
      1,
  );

  const activePreset =
    TRAJECTORY_PRESETS.find((preset) => preset.id === activePresetId) ??
    initialPreset ??
    FALLBACK_PRESET;
  const isAtSurveyWindowOrigin =
    Math.abs(origin.x - SURVEY_WINDOW_ORIGIN.x) < 1e-3 &&
    Math.abs(origin.y - SURVEY_WINDOW_ORIGIN.y) < 1e-3 &&
    Math.abs(origin.z - SURVEY_WINDOW_ORIGIN.z) < 1e-3;
  const effectivePreset: TrajectoryPreset = loadedHypothesis
    ? {
        id: `hypothesis:${loadedHypothesis.id}`,
        name: loadedHypothesis.name,
        summary: loadedHypothesis.summary,
        origin,
        target,
        uncertaintyDegrees,
        sources: [
          {
            label: "Origin",
            note: `${loadedHypothesis.attribution}. Visual estimate for geometry comparison only.`,
          },
        ],
      }
    : activePreset;
  const activeFrame = activeFrameSample?.exactMark ?? null;
  const activeFrameId = activeFrame?.id ?? null;
  const solution = useMemo(() => solveTrajectory(origin, target), [origin, target]);
  const sourceTrail = useMemo(
    () =>
      buildTrajectorySourceTrail({
        preset: effectivePreset,
        frameMark: activeFrame,
        frameSample: activeFrameSample,
        origin,
        target,
        uncertaintyDegrees,
      }),
    [
      activeFrame,
      activeFrameSample,
      effectivePreset,
      origin,
      target,
      uncertaintyDegrees,
    ],
  );
  const frameComparisons = useMemo(
    () =>
      TRAJECTORY_FRAME_MARKS.map((frame) => ({
        frame,
        comparison: compareTrajectoryToPlanePoint({
          origin,
          target,
          point: frame.target,
          axis: "z",
          uncertaintyDegrees,
        }),
      })),
    [origin, target, uncertaintyDegrees],
  );
  const rifleRangeResiduals = useMemo(() => ce884RifleRangeResiduals(), []);
  const bridgeRangeResiduals = useMemo(() => ce884BridgeRangeResiduals(), []);
  const windowElevation = useMemo(() => impliedWindowElevationStats(), []);
  const positionACopy = useMemo(() => positionADiscrepancyCopy(), []);
  const z313Mark =
    TRAJECTORY_FRAME_MARKS.find((mark) => mark.frame === 313) ?? null;
  const ce902Check = useMemo(
    () =>
      z313Mark ? checkCe902Z313(origin, z313Mark.target) : null,
    [origin, z313Mark],
  );
  const sceneDiscrepancies = useMemo(() => placedFramesVsScene(), []);
  const planBounds = useMemo(
    () =>
      buildTrajectoryPlanBounds([
        ...PLAN_LANDMARK_POINTS,
        origin,
        target,
        ...comparisonRays.flatMap((ray) => [ray.origin, ray.target]),
        ...TRAJECTORY_FRAME_MARKS.map((frame) => frame.target),
        ...frameComparisons.flatMap(({ comparison }) =>
          comparison.intersection?.isWithinSegment
            ? [comparison.intersection.point]
            : [],
        ),
      ]),
    [comparisonRays, frameComparisons, origin, target],
  );
  const uncertaintyRadiusFeet =
    Math.tan((uncertaintyDegrees * Math.PI) / 180) * solution.lineDistanceFeet;

  const applyPreset = (presetId: string) => {
    if (presetId.startsWith("hypothesis:")) return;
    const preset =
      TRAJECTORY_PRESETS.find((candidate) => candidate.id === presetId) ??
      initialPreset ??
      FALLBACK_PRESET;
    setLoadedHypothesis(null);
    setActivePresetId(preset.id);
    setOrigin(preset.origin);
    setTarget(preset.target);
    setUncertaintyDegrees(preset.uncertaintyDegrees);
    setActiveFrameSample(null);
  };

  const applyFrame = (frame: TrajectoryFrameMark) => {
    applyFrameNumber(frame.frame);
  };

  const applyFrameNumber = (frameNumber: number) => {
    const sample = buildTrajectoryFrameSample(frameNumber);
    if (!sample) return;

    setFrameScrubberValue(sample.frame);
    setActiveFrameSample(sample);
    setTarget(sample.target);
    setUncertaintyDegrees(sample.uncertaintyDegrees);
  };

  return (
    <div className={styles.shell}>
      <section className={styles.scenePanel} aria-label="Dealey Plaza 3D trajectory scene">
        <div className={styles.sceneToolbar}>
          <div><span className="eyebrow">Dallas · November 1963</span><h2>Dealey Plaza</h2></div>
          <label>Viewpoint <select aria-label="Reconstruction viewpoint" value={view} onChange={e=>changeView(e.target.value as PlazaView)}>
            {Object.entries(PLAZA_VIEWS).map(([id,v])=><option key={id} value={id}>{v.label}</option>)}
          </select></label>
          <button type="button" onClick={()=>cameraActions.current?.zoom(.8)} aria-label="Zoom in">+</button>
          <button type="button" onClick={()=>cameraActions.current?.zoom(1.25)} aria-label="Zoom out">−</button>
          <button type="button" onClick={()=>changeView("overview")}>Reset view</button>
          <label><input type="checkbox" checked={showLabels} onChange={e=>setShowLabels(e.target.checked)}/> Labels</label>
          <label><input type="checkbox" checked={lowPower} onChange={e=>setLowPower(e.target.checked)}/> Low power</label>
          <label><input type="checkbox" checked={showRay} onChange={e=>setShowRay(e.target.checked)}/> Window-frame ray</label>
        </div>
        {showRay && (
          <p className={styles.reconstructionNotice} role="status">
            {isAtSurveyWindowOrigin
              ? "Window-to-frame ray uses CE 884 stations on the Station C baseline at the reconstructed southeast bay. Those are the Commission's figures, not proof of a shot path. Researchers dispute some CE 884 frame labels."
              : `Primary ray loaded from ${loadedHypothesis ? loadedHypothesis.name : "a custom comparison origin"} to ${activeFrameSample ? `Z${activeFrameSample.frame}` : "the manual target"} (${formatFeet(solution.lineDistanceFeet)}, ${formatDegrees(solution.elevationAngleDegrees)} elevation). Visual estimate for geometry comparison only — not proof of a shot path.`}
          </p>
        )}
        <div className={styles.scene}>
          {sceneError && <div className={styles.sceneFallback} role="status">3D rendering is unavailable. The interactive plan, historical overlay and trajectory controls below remain available. Try low power mode to restart the renderer.</div>}
          <div className={styles.sceneCaption}>Drag to orbit · wheel / pinch to zoom · right drag to pan</div>
          <div className={styles.hud} aria-label="Trajectory readout">
            <HudItem label="Line distance" value={formatFeet(solution.lineDistanceFeet)} />
            <HudItem label="Horizontal" value={formatFeet(solution.horizontalDistanceFeet)} />
            <HudItem label="Elevation" value={formatDegrees(solution.elevationAngleDegrees)} />
            <HudItem label="Azimuth" value={formatDegrees(solution.azimuthDegrees)} />
          </div>
          <PlazaScene
            view={view}
            lowPower={lowPower}
            showLabels={showLabels}
            showRay={showRay}
            origin={origin}
            target={target}
            uncertaintyDegrees={uncertaintyDegrees}
            comparisonRays={comparisonRays}
            onError={setSceneError}
            cameraActionsRef={cameraActions}
          />
        </div>
        <details className={styles.reconstructionNotes}>
          <summary>Reconstruction sources, accuracy and usage</summary>
          <p>Source-informed architectural reconstruction. Documented anchors: 40 ft roadways, 10 ft outer sidewalks, approximately 24 ft fall from Houston to the underpass, and a 94 ft depository height (CE877). The depository footprint is 100 × 100 ft (TSHA). Curves, slopes between anchors, facade details, vegetation and street furniture are visual approximations.</p>
          <p>The southeast sixth-floor window is the reconstructed SE bay (CE 883/884 rifle-in-window). Zapruder frames that print a station number are placed on a straight Station C baseline fitted from CE 884 (station 2+34.5, Shaneyfelt, Houston west curb x = -20). {POSITION_A_PLACEMENT_SENTENCE} Elm Street in the scene is unchanged. The Zapruder pedestal, stockade fence and those camera viewpoints remain documented visual estimates and were not recalibrated. Share a viewpoint using the URL’s view parameter.</p>
          <p>{CE884_NOT_PROOF} {CE884_DISPUTES}</p>
          <p>The window-to-frame ray is hidden initially. Enabling it does not establish a shot source. Straight-line math is unchanged; window and CE 884 frame endpoints are inverse-mapped through the existing rigid plaza orientation so CE 884 distances survive that rotation. The knoll comparison preset stays on its previous schematic anchors. Historical-overlay control sources stay schematic and were not re-fit to the survey.</p>
          <ul>
            <li><a href="https://www.archives.gov/research/jfk/warren-commission-report/chapter-2.html">NARA: CE876 plaza diagram and CE2114–2116 photographs / plans</a></li>
            <li><a href="https://www.history-matters.com/archive/jfk/wc/wcvols/wh17/pdf/WH17_CE_877.pdf">CE877: contemporary physical description</a></li>
            <li><a href="https://www.aarclibrary.org/publib/jfk/wc/wcvols/wh17/pdf/WH17_CE_883.pdf">CE883: survey plat cardboard reproduction (WH17 p. 901)</a></li>
            <li><a href="https://www.history-matters.com/archive/jfk/wc/wcvols/wh17/html/WH_Vol17_0464b.htm">CE884: frame-station tabulation (WH17 p. 902)</a></li>
            <li><a href="https://www.history-matters.com/archive/jfk/wc/wcvols/wh18/pdf/WH18_CE_902.pdf">CE902: Z313 265.3 ft / 15°21′ (WH18 p. 95)</a></li>
            <li><a href="https://aarclibrary.org/publib/jfk/wc/wcvols/wh17/pdf/WH17_CE_882.pdf">CE882: survey tracing (illegible at WH17 p. 901; no CE 882 fit)</a></li>
            <li><a href="https://historymatters.com/archive/jfk/wc/wcvols/wh5/pdf/WH5_Shaneyfelt.pdf">Shaneyfelt testimony: Station C = 2+34.5 (5H 147–153)</a></li>
            <li><a href="https://texashistory.unt.edu/ark:/67531/metapth184960/">Dallas Times Herald photograph, November 23, 1963; Sixth Floor Museum / UNT</a></li>
            <li><a href="https://www.tshaonline.org/handbook/entries/texas-school-book-depository">TSHA: depository dimensions and history</a></li>
            <li><a href="https://npgallery.nps.gov/AssetDetail/NRIS/93001607">NPS: Dealey Plaza Historic District nomination</a></li>
            <li><a href="https://www3.dallascityhall.com/committee_briefings/briefings0511/QOL_Combined_052311.pdf">City of Dallas: historic drawings and renovation briefing (2011)</a></li>
          </ul>
          <p>All reconstruction meshes and lettering are original procedural geometry. Archival photographs are reference links, not imported textures. Lighting is illustrative; this scene is not survey-grade or a forensic reconstruction. Historical camera choices indicate a vicinity, not a calibrated lens or authenticated observer position.</p>
        </details>
        <CrossfirePanel
          activeFrame={frameScrubberValue}
          onComparisonRaysChange={setComparisonRays}
          onSelectView={changeView}
          onLoadPrimaryRay={({
            id,
            name,
            summary,
            attribution,
            origin: nextOrigin,
            target: nextTarget,
            uncertaintyDegrees: nextUncertainty,
            targetFrame,
          }) => {
            if (id === "tsbd-se-6th") {
              setLoadedHypothesis(null);
              setActivePresetId(
                targetFrame === 313
                  ? "tsbd-window-lower-elm"
                  : "tsbd-window-generic",
              );
            } else {
              setLoadedHypothesis({ id, name, summary, attribution });
            }
            setOrigin(nextOrigin);
            setTarget(nextTarget);
            setUncertaintyDegrees(nextUncertainty);
            setShowRay(true);
            const sample = buildTrajectoryFrameSample(targetFrame);
            setActiveFrameSample(sample);
            if (sample) setFrameScrubberValue(sample.frame);
          }}
        />
        <PlanView
          origin={origin}
          target={target}
          activeFrameId={activeFrameId}
          frameSample={activeFrameSample}
          frameComparisons={frameComparisons}
          comparisonRays={comparisonRays}
          bounds={planBounds}
        />
        <HistoricalImageOverlay
          origin={origin}
          target={target}
          activeFrameId={activeFrameId}
          frameSample={activeFrameSample}
          uncertaintyDegrees={uncertaintyDegrees}
          witnesses={historicalWitnesses}
          witnessStatus={historicalWitnessStatus}
        />
      </section>

      <aside className={styles.side}>
        <Panel title="Ray Controls">
          <label className={styles.selectControl}>
            <span className={styles.selectLabel}>Scenario preset</span>
            <select
              className={styles.select}
              value={loadedHypothesis ? `hypothesis:${loadedHypothesis.id}` : activePresetId}
              onChange={(event) => applyPreset(event.target.value)}
            >
              {TRAJECTORY_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.name}
                </option>
              ))}
              {loadedHypothesis ? (
                <option value={`hypothesis:${loadedHypothesis.id}`}>
                  {loadedHypothesis.name} (hypothesis)
                </option>
              ) : null}
            </select>
          </label>
          <p className={styles.presetSummary}>{effectivePreset.summary}</p>
          <div className={styles.frameSelector}>
            <div id={frameSelectorLabelId} className="eyebrow">
              Zapruder frame scrubber
            </div>
            <FrameScrubber
              labelId={frameSelectorLabelId}
              sample={activeFrameSample}
              value={frameScrubberValue}
              onChange={applyFrameNumber}
            />
            <div
              className={styles.frameRail}
              role="group"
              aria-label="CE 884 Zapruder frame markers"
            >
              {TRAJECTORY_FRAME_MARKS.map((frame) => (
                <button
                  key={frame.id}
                  className={styles.frameButton}
                  type="button"
                  aria-pressed={activeFrameId === frame.id}
                  onClick={() => applyFrame(frame)}
                >
                  <span className={styles.frameNumber}>Z{frame.frame}</span>
                  <span className={styles.frameLabel}>{frame.label}</span>
                  <span className={styles.frameTime}>
                    +{frame.timeSeconds.toFixed(2)}s
                  </span>
                </button>
              ))}
            </div>
          </div>
          <ControlGroup
            title="Origin"
            point={origin}
            controls={ORIGIN_CONTROLS}
            onChange={(next) => {
              setLoadedHypothesis(null);
              setOrigin(next);
              setActiveFrameSample(null);
            }}
          />
          <ControlGroup
            title="Target"
            point={target}
            controls={TARGET_CONTROLS}
            onChange={(next) => {
              setTarget(next);
              setActiveFrameSample(null);
            }}
          />
          <div className={styles.controlGroup}>
            <div className="eyebrow">Uncertainty</div>
            <label className={styles.control}>
              <span className={styles.controlLabel}>
                Angular tolerance
                <span className={styles.controlValue}>
                  {formatDegrees(uncertaintyDegrees)}
                </span>
              </span>
              <input
                className={styles.range}
                type="range"
                min={0.5}
                max={8}
                step={0.1}
                value={uncertaintyDegrees}
                onChange={(event) => {
                  setUncertaintyDegrees(Number(event.target.value));
                  setActiveFrameSample(null);
                }}
              />
            </label>
          </div>
        </Panel>

        <Panel title="Deterministic Math">
          <div className={styles.metricGrid}>
            <Metric label="Delta X" value={formatFeet(solution.dx)} />
            <Metric label="Delta Y" value={formatFeet(solution.dy)} />
            <Metric label="Delta Z" value={formatFeet(solution.dz)} />
            <Metric
              label={`Flight @ ${DEFAULT_MUZZLE_VELOCITY_FPS} fps`}
              value={`${solution.timeOfFlightSeconds.toFixed(3)} s`}
            />
            <Metric label="Cone radius" value={formatFeet(uncertaintyRadiusFeet)} />
          </div>
        </Panel>

        <Panel title="CE 884 survey checks">
          <p className={styles.panelNote}>
            Commission figures, not shot-path proof. Honest tolerance about{" "}
            {SURVEY_HONEST_TOLERANCE_FEET} ft. Rifle-range residuals are not
            independent of the two fitted baseline parameters (window
            along-baseline offset and |window−C|).
          </p>
          <p className={styles.panelNote}>{CE884_DISPUTES}</p>
          <div className={styles.intersectionList}>
            <div className={styles.intersectionRow}>
              <div className={styles.intersectionHeader}>
                <strong>Station C</strong>
              </div>
              <p>
                Shaneyfelt station {STATION_C.stationLabel} on Houston west
                curb x = {STATION_C.houstonWestCurbPlazaX}. Distance to C is
                station minus 234.5:{" "}
                {Object.entries(SHANEYFELT_DISTANCE_TO_STATION_C_FEET)
                  .map(([frame, feet]) => `Z${frame} ${feet} ft`)
                  .join("; ")}
                .
              </p>
            </div>
            <div className={styles.intersectionRow}>
              <div className={styles.intersectionHeader}>
                <strong>Fitted baseline</strong>
              </div>
              <p>
                Window {RIFLE_BASELINE_FIT.windowDistanceFromCFeet.toFixed(1)}{" "}
                ft from C, {RIFLE_BASELINE_FIT.alongBaselineOffsetFeet.toFixed(1)}{" "}
                ft up-baseline, {RIFLE_BASELINE_FIT.offLineDistanceFeet.toFixed(1)}{" "}
                ft off-line. Bearing{" "}
                {STATION_C_BASELINE.bearingFromEastDegrees.toFixed(1)}° from +X
                toward +Z. {STATION_C_BASELINE.geometryChoice}
              </p>
            </div>
            <div className={styles.intersectionRow}>
              <div className={styles.intersectionHeader}>
                <strong>Window elevation spread</strong>
              </div>
              <p>
                ELEV + K-R·sin(R-K-H) over the CE 884 rows is{" "}
                {windowElevation.spreadFeet.toFixed(2)} ft (
                {windowElevation.minFeet.toFixed(2)}–
                {windowElevation.maxFeet.toFixed(2)}).
              </p>
            </div>
            <div className={styles.intersectionRow}>
              <div className={styles.intersectionHeader}>
                <strong>Position A</strong>
              </div>
              <p>{positionACopy}</p>
            </div>
            {ce902Check ? (
              <div className={styles.intersectionRow}>
                <div className={styles.intersectionHeader}>
                  <strong>Z313 vs CE 902</strong>
                </div>
                <p>
                  {CE902_Z313_REPEAT_LABEL} Current origin{" "}
                  {ce902Check.lineDistanceFeet.toFixed(1)} ft /{" "}
                  {ce902Check.depressionDegrees.toFixed(2)}° depression; table{" "}
                  {ce902Check.expectedDistanceFeet.toFixed(1)} ft /{" "}
                  {formatDms(CE902.angleToRifle)}. Residual{" "}
                  {ce902Check.distanceErrorFeet >= 0 ? "+" : ""}
                  {ce902Check.distanceErrorFeet.toFixed(2)} ft.
                </p>
              </div>
            ) : null}
            {rifleRangeResiduals.map((row) => (
              <div className={styles.intersectionRow} key={`range-${row.label}`}>
                <div className={styles.intersectionHeader}>
                  <strong>Z{row.label} range residual</strong>
                </div>
                <p>
                  Horizontal K-R {row.observedHorizontalFeet.toFixed(2)} ft vs
                  baseline {row.predictedHorizontalFeet.toFixed(2)} ft (
                  {row.residualFeet >= 0 ? "+" : ""}
                  {row.residualFeet.toFixed(2)} ft).
                </p>
              </div>
            ))}
            <div className={styles.intersectionRow}>
              <div className={styles.intersectionHeader}>
                <strong>K-B bridge handrail</strong>
              </div>
              <p>
                Same r² = t² + 2bt + c model on K-B·cos(B-K-H), independent of
                the window. Max residual{" "}
                {BRIDGE_BASELINE_FIT.maxResidualFeet.toFixed(2)} ft. Handrail{" "}
                {(-BRIDGE_BASELINE_FIT.alongBaselineOffsetFeet).toFixed(0)} ft
                down-baseline, {BRIDGE_BASELINE_FIT.offLineDistanceFeet.toFixed(0)}{" "}
                ft off-line.
              </p>
            </div>
            {bridgeRangeResiduals.map((row) => (
              <div className={styles.intersectionRow} key={`bridge-${row.label}`}>
                <div className={styles.intersectionHeader}>
                  <strong>Z{row.label} K-B residual</strong>
                </div>
                <p>
                  Horizontal K-B {row.observedHorizontalFeet.toFixed(2)} ft vs
                  model {row.predictedHorizontalFeet.toFixed(2)} ft (
                  {row.residualFeet >= 0 ? "+" : ""}
                  {row.residualFeet.toFixed(2)} ft).
                </p>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Scene discrepancy">
          <p className={styles.panelNote}>
            The scene&apos;s Elm Street is a visual estimate until a later
            phase. {SCENE_ELM_OFFSET_NOTE}
          </p>
          <div className={styles.intersectionList}>
            {sceneDiscrepancies.map((row) => (
              <div className={styles.intersectionRow} key={row.frame}>
                <div className={styles.intersectionHeader}>
                  <strong>Z{row.frame}</strong>
                </div>
                <p>
                  Road gap {row.roadGapFeet >= 0 ? "+" : ""}
                  {row.roadGapFeet.toFixed(1)} ft (placed Y{" "}
                  {row.placedY.toFixed(2)} vs grade() {row.roadY.toFixed(2)}).
                  Lateral offset from scene Elm centerline{" "}
                  {row.elmLateralOffsetFeet.toFixed(1)} ft.
                </p>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Frame Intersections">
          <p className={styles.panelNote}>
            Each row projects the active ray through a frame target&apos;s
            north/south plane and compares that crossing to the sourced frame
            marker.
          </p>
          <div className={styles.intersectionList}>
            {frameComparisons.map(({ frame, comparison }) => (
              <FrameIntersectionRow
                key={frame.id}
                frame={frame}
                comparison={comparison}
              />
            ))}
          </div>
        </Panel>

        <Panel title="Assumptions">
          <ul className={styles.assumptionList}>
            <Assumption
              name="Coordinate frame"
              source="Plaza-relative feet: X east/west, Y elevation, Z north/south. Window stays at the reconstructed SE bay; CE 884 frames with stations sit on the Station C baseline. Other points can still be moved by hand."
            />
            <Assumption
              name="TSBD origin"
              source="CE 883/884 rifle-in-window at the reconstructed southeast sixth-floor bay. Not proof of a shooter."
            />
            <Assumption
              name="CE 884 targets"
              source={`Zapruder rows with station numbers are placed on the Station C baseline fitted from CE 884. ${POSITION_A_PLACEMENT_SENTENCE} Researchers dispute some frame labels. The survey is not treated as a shot path. Elm in the scene is a visual estimate until a later phase.`}
            />
            <Assumption
              name="Physics scope"
              source="Straight-line ray and travel-time readout; no drag, tumbling, deflection, or wound-ballistics model."
            />
            {effectivePreset.sources.map((source) => (
              <Assumption
                key={`${effectivePreset.id}-${source.label}`}
                name={source.label}
                source={source.note}
              />
            ))}
          </ul>
        </Panel>

        <Panel title="Source Trail">
          <ol className={styles.sourceTrail}>
            {sourceTrail.map((item) => (
              <SourceTrailItem key={item.id} item={item} />
            ))}
          </ol>
        </Panel>
      </aside>
    </div>
  );
}

function HistoricalImageOverlay({
  origin,
  target,
  activeFrameId,
  frameSample,
  uncertaintyDegrees,
  witnesses,
  witnessStatus,
}: {
  origin: TrajectoryPoint;
  target: TrajectoryPoint;
  activeFrameId: string | null;
  frameSample: TrajectoryFrameSample | null;
  uncertaintyDegrees: number;
  witnesses: DealeyPlazaWitness[];
  witnessStatus: "loading" | "ready" | "error";
}) {
  const overlayPaint = decideHistoricalOverlayPaint({
    origin,
    target,
    uncertaintyDegrees,
  });
  const witnessPoints = witnesses.map((witness) => ({
    witness,
    point: projectWitnessToHistoricalImage(
      witness.positionLat,
      witness.positionLng,
    ),
  }));
  const witnessStatusLabel =
    witnessStatus === "ready"
      ? `${witnesses.length} witness positions`
      : "Witness positions unavailable";

  return (
    <section
      className={styles.historicalPanel}
      aria-label="Historical Dealey Plaza image overlay"
    >
      <div className={styles.historicalHeader}>
        <div>
          <div className={styles.panelTitle}>Historical Image Overlay</div>
          <p className={styles.panelNote}>
            {HISTORICAL_DEALEY_IMAGE.title}.{" "}
            {HISTORICAL_DEALEY_IMAGE.calibrationNote}
          </p>
          <p className={styles.panelNote}>{overlayPaint.note}</p>
        </div>
        <a
          className={styles.historicalSource}
          href={HISTORICAL_DEALEY_IMAGE.sourceUrl}
          target="_blank"
          rel="noreferrer"
        >
          Image source
        </a>
      </div>
      <svg
        className={styles.historicalSvg}
        viewBox={`0 0 ${HISTORICAL_DEALEY_IMAGE.width} ${HISTORICAL_DEALEY_IMAGE.height}`}
        role="img"
        aria-label={overlayPaint.ariaLabel}
      >
        <image
          href={HISTORICAL_DEALEY_IMAGE.imageUrl}
          width={HISTORICAL_DEALEY_IMAGE.width}
          height={HISTORICAL_DEALEY_IMAGE.height}
          preserveAspectRatio="xMidYMid meet"
        />
        <rect
          className={styles.historicalScrim}
          width={HISTORICAL_DEALEY_IMAGE.width}
          height={HISTORICAL_DEALEY_IMAGE.height}
        />
        {overlayPaint.cone.paint ? (
          <polygon
            className={styles.historicalCone}
            points={[
              overlayPaint.cone.origin,
              overlayPaint.cone.left,
              overlayPaint.cone.right,
            ]
              .map((point) => `${point.x},${point.y}`)
              .join(" ")}
          />
        ) : null}
        {overlayPaint.ray.paint ? (
          <line
            className={styles.historicalRay}
            x1={overlayPaint.origin.point.x}
            y1={overlayPaint.origin.point.y}
            x2={overlayPaint.target.point.x}
            y2={overlayPaint.target.point.y}
          />
        ) : null}
        {witnessPoints.map(({ witness, point }) => (
          <circle
            key={witness.witnessId}
            className={styles.historicalWitness}
            data-origin={historicalWitnessTone(witness.shotOriginPerceived)}
            cx={point.x}
            cy={point.y}
            r="3.7"
          >
            <title>{`${witness.name}: ${witness.positionDescription}`}</title>
          </circle>
        ))}
        {TRAJECTORY_FRAME_MARKS.map((frame) => {
          const painted = overlayPaint.frames.find(
            (item) => item.frame === frame.frame,
          );
          if (!painted?.paint) return null;
          return (
            <g key={frame.id}>
              <circle
                className={styles.historicalFrame}
                data-active={activeFrameId === frame.id}
                cx={painted.point.x}
                cy={painted.point.y}
                r={activeFrameId === frame.id ? 6 : 4.4}
              />
              <text
                className={styles.historicalFrameLabel}
                x={painted.point.x + 7}
                y={painted.point.y - 7}
              >
                Z{frame.frame}
              </text>
            </g>
          );
        })}
        {HISTORICAL_MAP_CALIBRATION.trajectoryControlPoints.map((control) => (
          <g key={control.id} className={styles.historicalCalibrationPoint}>
            <line
              x1={control.image.x - 5}
              y1={control.image.y}
              x2={control.image.x + 5}
              y2={control.image.y}
            />
            <line
              x1={control.image.x}
              y1={control.image.y - 5}
              x2={control.image.x}
              y2={control.image.y + 5}
            />
            <circle cx={control.image.x} cy={control.image.y} r="2.6" />
            <title>{control.label}</title>
          </g>
        ))}
        {overlayPaint.origin.paint ? (
          <circle
            className={styles.historicalOrigin}
            cx={overlayPaint.origin.point.x}
            cy={overlayPaint.origin.point.y}
            r="6"
          />
        ) : null}
        {overlayPaint.target.paint ? (
          <circle
            className={styles.historicalTarget}
            cx={overlayPaint.target.point.x}
            cy={overlayPaint.target.point.y}
            r="6"
          />
        ) : null}
        {frameSample && overlayPaint.target.paint ? (
          <text
            className={styles.historicalActiveFrameLabel}
            x={overlayPaint.target.point.x + 8}
            y={overlayPaint.target.point.y + 16}
          >
            Z{frameSample.frame}
          </text>
        ) : null}
      </svg>
      <div className={styles.historicalFooter}>
        <div className={styles.historicalLegend} aria-hidden="true">
          <span><i className={styles.legendOrigin} /> Origin</span>
          <span><i className={styles.legendTarget} /> Target</span>
          <span><i className={styles.legendCrossing} /> Frame</span>
          <span><i className={styles.legendWitness} /> Witness</span>
          <span><i className={styles.legendCalibration} /> Fit point</span>
        </div>
        <div className={styles.historicalMetaGroup}>
          {frameSample ? (
            <span className={styles.historicalFrameMeta} aria-hidden="true">
              Z{frameSample.frame}
            </span>
          ) : null}
          <div
            className={styles.historicalMeta}
            aria-live="polite"
            aria-atomic="true"
          >
            {witnessStatusLabel} / fit residuals: ray{" "}
            {HISTORICAL_MAP_CALIBRATION.trajectoryResidualPixels.toFixed(1)} px,
            witnesses{" "}
            {HISTORICAL_MAP_CALIBRATION.witnessResidualPixels.toFixed(1)} px
          </div>
        </div>
      </div>
      <details className={styles.calibrationDetails}>
        <summary>Calibration diagnostics</summary>
        <div className={styles.calibrationStats}>
          <div>
            <span>Ray fit residual</span>
            <strong>
              {HISTORICAL_MAP_CALIBRATION.trajectoryResidualPixels.toFixed(1)} px
            </strong>
          </div>
          <div>
            <span>Witness fit residual</span>
            <strong>
              {HISTORICAL_MAP_CALIBRATION.witnessResidualPixels.toFixed(1)} px
            </strong>
          </div>
        </div>
        <ul className={styles.calibrationList}>
          {HISTORICAL_MAP_CALIBRATION.trajectoryControlPoints.map((control) => (
            <li key={control.id}>
              <span>{control.label}</span>
              <code>
                X {control.source.u.toFixed(1)} / Z {control.source.v.toFixed(1)} /
                px {control.image.x.toFixed(0)}, {control.image.y.toFixed(0)}
              </code>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.panel}>
      <div className={styles.panelTitle}>{title}</div>
      {children}
    </section>
  );
}

function HudItem({ label, value }: { label: string; value: string }) {
  return (
    <div className={styles.hudItem}>
      <span className={styles.hudLabel}>{label}</span>
      <span className={styles.hudValue}>{value}</span>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className={styles.metric}>
      <div className={styles.metricLabel}>{label}</div>
      <div className={styles.metricValue}>{value}</div>
    </div>
  );
}

function FrameScrubber({
  labelId,
  sample,
  value,
  onChange,
}: {
  labelId: string;
  sample: TrajectoryFrameSample | null;
  value: number;
  onChange: (frameNumber: number) => void;
}) {
  const datalistId = useId();
  const firstFrame = TRAJECTORY_FRAME_MARKS[0];
  const lastFrame = TRAJECTORY_FRAME_MARKS[TRAJECTORY_FRAME_MARKS.length - 1];

  if (!firstFrame || !lastFrame) return null;

  const span = Math.max(lastFrame.frame - firstFrame.frame, 1);

  return (
    <div className={styles.frameScrubber}>
      <input
        className={styles.frameRange}
        type="range"
        min={firstFrame.frame}
        max={lastFrame.frame}
        step={1}
        value={value}
        list={datalistId}
        aria-labelledby={labelId}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <datalist id={datalistId}>
        {TRAJECTORY_FRAME_MARKS.map((frame) => (
          <option key={frame.id} value={frame.frame} label={`Z${frame.frame}`} />
        ))}
      </datalist>
      <div className={styles.frameTicks} aria-hidden="true">
        {TRAJECTORY_FRAME_MARKS.reduce<{ pct: number; id: string; frame: number }[]>(
          (acc, frame, idx, arr) => {
            const pct = ((frame.frame - firstFrame.frame) / span) * 100;
            const prev = acc[acc.length - 1];
            const isLast = idx === arr.length - 1;
            if (!prev || isLast || pct - prev.pct >= 20) {
              if (isLast && prev && prev !== acc[0] && pct - prev.pct < 20) {
                acc.pop();
              }
              acc.push({ pct, id: frame.id, frame: frame.frame });
            }
            return acc;
          },
          [],
        ).map((tick) => (
          <span key={tick.id} style={{ left: `${tick.pct}%` }}>
            Z{tick.frame}
          </span>
        ))}
      </div>
      <div className={styles.frameScrubberMeta}>
        <strong>{formatFrameSampleLabel(sample)}</strong>
        <span>{formatFrameSampleDetail(sample)}</span>
      </div>
    </div>
  );
}

function PlanView({
  origin,
  target,
  activeFrameId,
  frameSample,
  frameComparisons,
  comparisonRays,
  bounds,
}: {
  origin: TrajectoryPoint;
  target: TrajectoryPoint;
  activeFrameId: string | null;
  frameSample: TrajectoryFrameSample | null;
  frameComparisons: Array<{
    frame: TrajectoryFrameMark;
    comparison: TrajectoryPlanePointComparison;
  }>;
  comparisonRays: readonly ComparisonRay[];
  bounds: ReturnType<typeof buildTrajectoryPlanBounds>;
}) {
  const originPoint = projectPlanPoint(origin, bounds);
  const targetPoint = projectPlanPoint(target, bounds);
  const elmStreetPath = [
    projectPlanPoint({ x: -86, y: 0, z: 10 }, bounds),
    projectPlanPoint({ x: -26, y: 0, z: -16 }, bounds),
    projectPlanPoint({ x: 28, y: 0, z: -48 }, bounds),
    projectPlanPoint({ x: 78, y: 0, z: -84 }, bounds),
  ];
  const windowSightlinePath = TRAJECTORY_FRAME_MARKS.map((frame) =>
    projectPlanPoint(frame.target, bounds),
  );

  return (
    <section className={styles.planPanel} aria-label="Linked 2D trajectory plan view">
      <div className={styles.planHeader}>
        <div>
          <div className={styles.panelTitle}>Linked 2D Plan View</div>
          <p className={styles.panelNote}>
            Top-down X/Z projection using the same active ray, frame markers,
            and intersection math as the 3D scene.
          </p>
        </div>
        <div className={styles.planLegend} aria-hidden="true">
          <span><i className={styles.legendOrigin} /> Origin</span>
          <span><i className={styles.legendTarget} /> Target</span>
          <span><i className={styles.legendCrossing} /> Crossing</span>
          <span><i className={styles.legendRoad} /> Schematic Elm</span>
          <span><i className={styles.legendSightline} /> Window sightline</span>
        </div>
      </div>
      <svg
        className={styles.planSvg}
        viewBox={`0 0 ${PLAN_VIEW_WIDTH} ${PLAN_VIEW_HEIGHT}`}
        role="img"
        aria-label="Top-down plan view of the active trajectory ray and frame intersections"
      >
        <rect
          className={styles.planGround}
          x="0"
          y="0"
          width={PLAN_VIEW_WIDTH}
          height={PLAN_VIEW_HEIGHT}
        />
        <polyline
          className={styles.planRoad}
          points={elmStreetPath.map((point) => `${point.x},${point.y}`).join(" ")}
        />
        <polyline
          className={styles.planSightline}
          points={windowSightlinePath.map((point) => `${point.x},${point.y}`).join(" ")}
        />
        <rect
          className={styles.planTsbd}
          x={projectPlanPoint({ x: -79, y: 0, z: 59 }, bounds).x}
          y={projectPlanPoint({ x: -79, y: 0, z: 59 }, bounds).y}
          width="56"
          height="38"
          rx="2"
        />
        <line
          className={styles.planRay}
          x1={originPoint.x}
          y1={originPoint.y}
          x2={targetPoint.x}
          y2={targetPoint.y}
        />
        {comparisonRays.map((ray) => {
          const rayOrigin = projectPlanPoint(ray.origin, bounds);
          const rayTarget = projectPlanPoint(ray.target, bounds);
          const estimatedWidth = ray.shortLabel.length * 6.5 + 12;
          const alignEnd = rayOrigin.x + estimatedWidth > PLAN_VIEW_WIDTH - 4;
          const labelX = alignEnd ? rayOrigin.x - 8 : rayOrigin.x + 8;
          const labelY = rayOrigin.y < 20 ? rayOrigin.y + 14 : rayOrigin.y - 7;
          return (
            <g key={ray.id}>
              <line
                x1={rayOrigin.x}
                y1={rayOrigin.y}
                x2={rayTarget.x}
                y2={rayTarget.y}
                stroke="var(--surface)"
                strokeWidth="4"
                opacity="0.72"
                vectorEffect="non-scaling-stroke"
              />
              <line
                x1={rayOrigin.x}
                y1={rayOrigin.y}
                x2={rayTarget.x}
                y2={rayTarget.y}
                stroke={ray.colorCss}
                strokeWidth="2.2"
                strokeDasharray="6 3"
                vectorEffect="non-scaling-stroke"
              />
              {renderPlanShape(ray.shape, rayOrigin.x, rayOrigin.y, ray.colorCss)}
              <text
                x={labelX}
                y={labelY}
                textAnchor={alignEnd ? "end" : "start"}
                fill="var(--text)"
                fontFamily="var(--font-mono)"
                fontSize="10"
                paintOrder="stroke"
                stroke="var(--surface)"
                strokeWidth="3px"
              >
                {ray.shortLabel}
              </text>
            </g>
          );
        })}
        {frameComparisons.map(({ frame, comparison }, idx) => {
          const framePoint = projectPlanPoint(frame.target, bounds);
          const crossing = comparison.intersection?.isWithinSegment
            ? projectPlanPoint(comparison.intersection.point, bounds)
            : null;

          return (
            <g key={frame.id}>
              <circle
                className={styles.planFramePoint}
                data-active={activeFrameId === frame.id}
                cx={framePoint.x}
                cy={framePoint.y}
                r={activeFrameId === frame.id ? 5 : 3.5}
              />
              <text
                className={styles.planFrameLabel}
                x={framePoint.x + 7}
                y={framePoint.y + (idx % 2 === 0 ? -12 : 18)}
              >
                Z{frame.frame}
              </text>
              {crossing ? (
                <circle
                  className={styles.planCrossing}
                  cx={crossing.x}
                  cy={crossing.y}
                  r="4"
                />
              ) : null}
            </g>
          );
        })}
        <circle
          className={styles.planOrigin}
          cx={originPoint.x}
          cy={originPoint.y}
          r="6"
        />
        <circle
          className={styles.planTarget}
          cx={targetPoint.x}
          cy={targetPoint.y}
          r="6"
        />
        {frameSample ? (
          <text
            className={styles.planActiveFrameLabel}
            x={targetPoint.x + 8}
            y={targetPoint.y + 15}
          >
            Z{frameSample.frame}
          </text>
        ) : null}
      </svg>
    </section>
  );
}

function renderPlanShape(
  shape: ComparisonRay["shape"],
  cx: number,
  cy: number,
  colorCss: string,
) {
  switch (shape) {
    case "diamond":
      return (
        <polygon
          points={`${cx},${cy - 6} ${cx + 6},${cy} ${cx},${cy + 6} ${cx - 6},${cy}`}
          fill={colorCss}
          stroke="var(--surface)"
          strokeWidth="1.4"
        />
      );
    case "square":
      return (
        <rect
          x={cx - 5}
          y={cy - 5}
          width="10"
          height="10"
          fill={colorCss}
          stroke="var(--surface)"
          strokeWidth="1.4"
        />
      );
    case "triangle":
      return (
        <polygon
          points={`${cx},${cy - 6} ${cx + 6},${cy + 5} ${cx - 6},${cy + 5}`}
          fill={colorCss}
          stroke="var(--surface)"
          strokeWidth="1.4"
        />
      );
    case "hexagon":
      return (
        <polygon
          points={`${cx},${cy - 6} ${cx + 5.2},${cy - 3} ${cx + 5.2},${cy + 3} ${cx},${cy + 6} ${cx - 5.2},${cy + 3} ${cx - 5.2},${cy - 3}`}
          fill={colorCss}
          stroke="var(--surface)"
          strokeWidth="1.3"
        />
      );
    case "cross":
      return (
        <path
          d={`M${cx - 2},${cy - 6} H${cx + 2} V${cy - 2} H${cx + 6} V${cy + 2} H${cx + 2} V${cy + 6} H${cx - 2} V${cy + 2} H${cx - 6} V${cy - 2} H${cx - 2} Z`}
          fill={colorCss}
          stroke="var(--surface)"
          strokeWidth="1.1"
        />
      );
    case "ring":
      return (
        <circle
          cx={cx}
          cy={cy}
          r="5"
          fill="var(--surface)"
          stroke={colorCss}
          strokeWidth="3"
        />
      );
    default:
      return (
        <circle
          cx={cx}
          cy={cy}
          r="5.5"
          fill={colorCss}
          stroke="var(--surface)"
          strokeWidth="1.4"
        />
      );
  }
}

function FrameIntersectionRow({
  frame,
  comparison,
}: {
  frame: TrajectoryFrameMark;
  comparison: TrajectoryPlanePointComparison;
}) {
  const { intersection, missDistanceFeet, coneRadiusFeet } = comparison;
  const hasCrossing =
    intersection !== null &&
    intersection.isWithinSegment &&
    missDistanceFeet !== null &&
    coneRadiusFeet !== null;
  const status = !hasCrossing
    ? "Outside ray"
    : comparison.isWithinCone
      ? "Inside cone"
      : "Misses cone";
  const crossing = hasCrossing
    ? `Crosses at X ${intersection.point.x.toFixed(1)} / Y ${intersection.point.y.toFixed(1)}`
    : "No crossing inside the current ray segment";

  return (
    <div className={styles.intersectionRow}>
      <div className={styles.intersectionHeader}>
        <div>
          <div className={styles.intersectionFrame}>Z{frame.frame}</div>
          <div className={styles.intersectionLabel}>{frame.label}</div>
        </div>
        <span className={styles.intersectionStatus} data-state={status}>
          {status}
        </span>
      </div>
      <div className={styles.intersectionDetail}>{crossing}</div>
      <div className={styles.intersectionMetrics}>
        <span>
          Miss{" "}
          <strong>
            {missDistanceFeet === null
              ? "n/a"
              : formatFeet(missDistanceFeet)}
          </strong>
        </span>
        <span>
          Cone{" "}
          <strong>
            {coneRadiusFeet === null
              ? "n/a"
              : formatFeet(coneRadiusFeet)}
          </strong>
        </span>
      </div>
    </div>
  );
}

function projectPlanPoint(
  point: TrajectoryPoint,
  bounds: ReturnType<typeof buildTrajectoryPlanBounds>,
) {
  return projectTrajectoryPlanPoint({
    point,
    bounds,
    width: PLAN_VIEW_WIDTH,
    height: PLAN_VIEW_HEIGHT,
    padding: PLAN_VIEW_PADDING,
  });
}

function Assumption({ name, source }: { name: string; source: string }) {
  return (
    <li className={styles.assumption}>
      <div className={styles.assumptionName}>{name}</div>
      <div className={styles.assumptionSource}>{source}</div>
    </li>
  );
}

function SourceTrailItem({ item }: { item: TrajectorySourceTrailItem }) {
  const value = item.href ? (
    <a className={styles.sourceLink} href={item.href}>
      {item.value}
    </a>
  ) : (
    item.value
  );

  return (
    <li className={styles.sourceTrailItem}>
      <div className={styles.sourceTrailLabel}>{item.label}</div>
      <div className={styles.sourceTrailValue}>{value}</div>
      <div className={styles.sourceTrailDetail}>{item.detail}</div>
    </li>
  );
}

function ControlGroup({
  title,
  point,
  controls,
  onChange,
}: {
  title: string;
  point: TrajectoryPoint;
  controls: ControlSpec[];
  onChange: (next: TrajectoryPoint) => void;
}) {
  return (
    <div className={styles.controlGroup}>
      <div className="eyebrow">{title}</div>
      {controls.map((control) => (
        <label key={control.label} className={styles.control}>
          <span className={styles.controlLabel}>
            {control.label}
            <span className={styles.controlValue}>
              {formatFeet(point[control.key])}
            </span>
          </span>
          <input
            className={styles.range}
            type="range"
            min={control.min}
            max={control.max}
            step={control.step ?? 1}
            value={point[control.key]}
            onChange={(event) =>
              onChange({
                ...point,
                [control.key]: Number(event.target.value),
              })
            }
          />
        </label>
      ))}
    </div>
  );
}

function formatFrameSampleLabel(sample: TrajectoryFrameSample | null): string {
  if (!sample) return "Manual target";
  if (sample.exactMark) {
    return `Z${sample.frame} - ${sample.exactMark.label}`;
  }
  return `Z${sample.frame} - interpolated`;
}

function formatFrameSampleDetail(sample: TrajectoryFrameSample | null): string {
  if (!sample) return "Current coordinates are driven by the manual controls.";
  if (sample.exactMark) {
    return `+${sample.timeSeconds.toFixed(2)}s / configured marker`;
  }
  return `+${sample.timeSeconds.toFixed(2)}s / ${Math.round(sample.interpolation * 100)}% from Z${sample.lowerMark.frame} to Z${sample.upperMark.frame}`;
}

function historicalWitnessTone(origin: string | null): string {
  switch (origin) {
    case "Texas School Book Depository":
      return "tsbd";
    case "Grassy knoll / stockade fence":
      return "knoll";
    case "Triple underpass area":
      return "underpass";
    default:
      return "unknown";
  }
}
