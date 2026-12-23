"use client";

import { useEffect, useId, useMemo, useState } from "react";
import type { PlazaView } from "./plaza-1963-views";
import { TRAJECTORY_FRAME_MARKS } from "@/lib/trajectory-evidence";
import { formatDegrees, formatFeet, type TrajectoryPoint } from "@/lib/trajectory";
import {
  buildSolvedComparisonRays,
  HYPOTHESIS_BUNDLES,
  HYPOTHESIZED_POSITIONS,
  resolveFrameTarget,
  type ComparisonRay,
  type HypothesisSelection,
  type ShooterMarkerShape,
  type SolvedComparisonRay,
} from "@/lib/trajectory-hypotheses";
import styles from "./crossfire-panel.module.css";

const EMPTY_SOLVED_RAYS: SolvedComparisonRay[] = [];

export type CrossfirePanelProps = {
  activeFrame: number;
  onComparisonRaysChange: (rays: ComparisonRay[]) => void;
  onSelectView: (view: PlazaView) => void;
  onLoadPrimaryRay: (payload: {
    id: string;
    name: string;
    summary: string;
    attribution: string;
    origin: TrajectoryPoint;
    target: TrajectoryPoint;
    uncertaintyDegrees: number;
    targetFrame: number;
  }) => void;
};

type FrameChoice = number | "follow";

export default function CrossfirePanel({
  activeFrame,
  onComparisonRaysChange,
  onSelectView,
  onLoadPrimaryRay,
}: CrossfirePanelProps) {
  const headingId = useId();
  const tableCaptionId = useId();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [frameOverrides, setFrameOverrides] = useState<Record<string, FrameChoice>>(
    () =>
      Object.fromEntries(
        HYPOTHESIZED_POSITIONS.map((pos) => [pos.id, pos.defaultFrame]),
      ),
  );
  const [showCones, setShowCones] = useState(false);
  const [isStackedTable, setIsStackedTable] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 680px)");
    const sync = () => setIsStackedTable(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const selections = useMemo<HypothesisSelection[]>(
    () =>
      selectedIds.map((positionId) => ({
        positionId,
        frame: frameOverrides[positionId] ?? "follow",
      })),
    [selectedIds, frameOverrides],
  );

  const hasFollow = selections.some((sel) => sel.frame === "follow");
  const effectiveScrubberFrame = hasFollow ? activeFrame : 0;

  const solvedRays = useMemo(
    () =>
      selections.length === 0
        ? EMPTY_SOLVED_RAYS
        : buildSolvedComparisonRays(selections, effectiveScrubberFrame, showCones),
    [selections, effectiveScrubberFrame, showCones],
  );

  useEffect(() => {
    onComparisonRaysChange(solvedRays);
  }, [onComparisonRaysChange, solvedRays]);

  const activeBundleId = useMemo(() => {
    for (const bundle of HYPOTHESIS_BUNDLES) {
      if (bundle.entries.length !== selectedIds.length) continue;
      const matchesAll = bundle.entries.every(
        (entry) =>
          selectedIds.includes(entry.positionId) &&
          (frameOverrides[entry.positionId] ?? "follow") === entry.frame,
      );
      if (matchesAll) return bundle.id;
    }
    return null;
  }, [selectedIds, frameOverrides]);

  const togglePosition = (positionId: string, checked: boolean) => {
    setSelectedIds((prev) => {
      if (checked) {
        return prev.includes(positionId) ? prev : [...prev, positionId];
      }
      return prev.filter((id) => id !== positionId);
    });
  };

  const applyBundle = (bundleId: string) => {
    const bundle = HYPOTHESIS_BUNDLES.find((b) => b.id === bundleId);
    if (!bundle) return;
    setSelectedIds(bundle.entries.map((entry) => entry.positionId));
    setFrameOverrides((prev) => {
      const next = { ...prev };
      for (const entry of bundle.entries) {
        next[entry.positionId] = entry.frame;
      }
      return next;
    });
  };

  const showAllPositions = () => {
    setSelectedIds(HYPOTHESIZED_POSITIONS.map((pos) => pos.id));
  };

  const clearOverlay = () => {
    setSelectedIds([]);
  };

  const syncAllToScrubber = () => {
    setFrameOverrides((prev) => {
      const next = { ...prev };
      for (const id of selectedIds) {
        next[id] = "follow";
      }
      return next;
    });
  };

  return (
    <section className={styles.panel} aria-labelledby={headingId}>
      <div className={styles.header}>
        <h2 id={headingId} className={styles.heading}>
          Hypothesized shooter positions &amp; crossfire
        </h2>
        <p className={styles.disclaimer}>
          Toggle one or more candidate positions to compare straight-line rays,
          elevation angles, and reference flight times simultaneously in the 3D
          scene and 2D plan view. Coordinates are visual estimates anchored to
          the 1963 plaza model for geometry comparison only — not forensic proof
          or endorsement of any theory.
        </p>
      </div>

      <div className={styles.bundleSection}>
        <div className={styles.bundleLabel}>Theory bundles</div>
        <div
          className={styles.bundleBar}
          role="group"
          aria-label="Crossfire hypothesis bundles"
        >
          {HYPOTHESIS_BUNDLES.map((bundle) => (
            <button
              key={bundle.id}
              type="button"
              className={styles.bundleButton}
              aria-pressed={activeBundleId === bundle.id}
              title={bundle.description}
              onClick={() => applyBundle(bundle.id)}
            >
              {bundle.name}
            </button>
          ))}
          <button
            type="button"
            className={styles.utilityButton}
            onClick={showAllPositions}
          >
            Show all 7
          </button>
          <button
            type="button"
            className={styles.utilityButton}
            onClick={clearOverlay}
            disabled={selectedIds.length === 0}
          >
            Clear overlay
          </button>
          {selectedIds.length > 0 ? (
            <button
              type="button"
              className={styles.utilityButton}
              onClick={syncAllToScrubber}
            >
              Sync all frames to scrubber
            </button>
          ) : null}
        </div>
        <div className={styles.toolbarOptions}>
          <label className={styles.checkboxLabel}>
            <input
              type="checkbox"
              className={styles.checkboxInput}
              checked={showCones}
              onChange={(event) => setShowCones(event.target.checked)}
            />
            Show uncertainty cones
          </label>
        </div>
      </div>

      <div className={styles.positionList}>
        {HYPOTHESIZED_POSITIONS.map((pos) => {
          const active = selectedIds.includes(pos.id);
          const frameChoice = frameOverrides[pos.id] ?? "follow";
          const targetFrame =
            frameChoice === "follow" ? activeFrame : frameChoice;
          return (
            <article
              key={pos.id}
              className={styles.positionCard}
              data-active={active}
              aria-labelledby={`hypothesis-name-${pos.id}`}
            >
              <div className={styles.cardHeader}>
                <label className={styles.cardCheckLabel}>
                  <input
                    type="checkbox"
                    className={styles.checkboxInput}
                    checked={active}
                    onChange={(event) =>
                      togglePosition(pos.id, event.target.checked)
                    }
                  />
                  <ShooterShapeIcon
                    shape={pos.shape}
                    colorCss={pos.colorCss}
                    className={styles.markerSvg}
                  />
                  <span id={`hypothesis-name-${pos.id}`}>{pos.name}</span>
                </label>
              </div>

              <div>
                <span className={styles.statusBadge}>{pos.claimStatus}</span>
              </div>

              <div className={styles.cardControls}>
                <label className={styles.frameField}>
                  <span>Target frame</span>
                  <select
                    className={styles.frameSelect}
                    aria-label={`Target frame for ${pos.name}`}
                    value={frameChoice === "follow" ? "follow" : String(frameChoice)}
                    onChange={(event) => {
                      const raw = event.target.value;
                      setFrameOverrides((prev) => ({
                        ...prev,
                        [pos.id]: raw === "follow" ? "follow" : Number(raw),
                      }));
                    }}
                  >
                    <option value="follow">
                      Follow scrubber (Z{activeFrame})
                    </option>
                    {TRAJECTORY_FRAME_MARKS.map((mark) => (
                      <option key={mark.id} value={String(mark.frame)}>
                        Z{mark.frame} — {mark.label}
                      </option>
                    ))}
                  </select>
                </label>

                <div className={styles.actionRow}>
                  <button
                    type="button"
                    className={styles.actionButton}
                    aria-label={`Camera POV for ${pos.name}`}
                    onClick={() => onSelectView(pos.viewId)}
                  >
                    Camera POV
                  </button>
                  <button
                    type="button"
                    className={styles.actionButton}
                    aria-label={`Load in primary ray: ${pos.name}`}
                    onClick={() => {
                      const resolved = resolveFrameTarget(targetFrame);
                      onLoadPrimaryRay({
                        id: pos.id,
                        name: pos.name,
                        summary: pos.summary,
                        attribution: pos.attribution,
                        origin: pos.origin,
                        target: resolved.target,
                        uncertaintyDegrees: pos.uncertaintyDegrees,
                        targetFrame: resolved.frame,
                      });
                    }}
                  >
                    Load in primary ray
                  </button>
                </div>
              </div>

              <details className={styles.details}>
                <summary>Sources &amp; positioning notes</summary>
                <div className={styles.detailsBody}>
                  <p>{pos.summary}</p>
                  <p>
                    <strong>Reference:</strong> {pos.attribution}
                  </p>
                  <p>
                    <strong>Ballistics ref.:</strong> {pos.weaponLabel} (
                    {pos.muzzleVelocityFps} fps)
                  </p>
                  <p className={styles.coordMono}>
                    Plaza ft: X {pos.plazaOrigin.x.toFixed(1)} / Y{" "}
                    {pos.plazaOrigin.y.toFixed(1)} / Z{" "}
                    {pos.plazaOrigin.z.toFixed(1)}
                  </p>
                </div>
              </details>
            </article>
          );
        })}
      </div>

      {solvedRays.length > 0 ? (
        <>
          <div
            tabIndex={isStackedTable ? undefined : 0}
            role="region"
            aria-labelledby={tableCaptionId}
            className={styles.tableWrapper}
          >
            <table className={styles.comparisonTable}>
              <caption id={tableCaptionId} className={styles.tableCaption}>
                Geometry comparison for active hypothesized positions
              </caption>
              <thead>
                <tr>
                  <th scope="col">Position</th>
                  <th scope="col">Target</th>
                  <th scope="col">Line dist.</th>
                  <th scope="col">Horizontal</th>
                  <th scope="col">Elev. angle</th>
                  <th scope="col">Azimuth</th>
                  <th scope="col">Flight time</th>
                  <th scope="col">Cone radius</th>
                </tr>
              </thead>
              <tbody>
                {solvedRays.map((ray) => (
                  <tr key={ray.id}>
                    <th scope="row">
                      <span className={styles.rowHeaderInner}>
                        <ShooterShapeIcon
                          shape={ray.shape}
                          colorCss={ray.colorCss}
                          className={styles.markerSvg}
                        />
                        <span>{ray.shortLabel}</span>
                      </span>
                    </th>
                    <td className={styles.monoCell}>Z{ray.targetFrame}</td>
                    <td className={styles.monoCell}>
                      {formatFeet(ray.solution.lineDistanceFeet)}
                    </td>
                    <td className={styles.monoCell}>
                      {formatFeet(ray.solution.horizontalDistanceFeet)}
                    </td>
                    <td className={styles.monoCell}>
                      {formatDegrees(ray.solution.elevationAngleDegrees)}
                    </td>
                    <td className={styles.monoCell}>
                      {formatDegrees(ray.solution.azimuthDegrees)}
                    </td>
                    <td className={styles.monoCell}>
                      {ray.solution.timeOfFlightSeconds.toFixed(3)} s @{" "}
                      {ray.muzzleVelocityFps} fps
                    </td>
                    <td className={styles.monoCell}>
                      {formatFeet(ray.coneRadiusFeet)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className={styles.tableNote}>
            Negative elevation angles point downward toward Elm Street; positive
            angles point upward. Flight time is straight-line distance divided
            by reference muzzle velocity (no drag, drop, or deflection model).
          </p>
        </>
      ) : null}
    </section>
  );
}

function ShooterShapeIcon({
  shape,
  colorCss,
  className,
}: {
  shape: ShooterMarkerShape;
  colorCss: string;
  className?: string;
}) {
  return (
    <svg
      className={className}
      viewBox="0 0 16 16"
      aria-hidden="true"
      focusable="false"
    >
      {shape === "circle" ? (
        <circle cx="8" cy="8" r="5.5" fill={colorCss} stroke="var(--surface)" strokeWidth="1.5" />
      ) : shape === "diamond" ? (
        <polygon points="8,1.5 14.5,8 8,14.5 1.5,8" fill={colorCss} stroke="var(--surface)" strokeWidth="1.3" />
      ) : shape === "square" ? (
        <rect x="2.5" y="2.5" width="11" height="11" fill={colorCss} stroke="var(--surface)" strokeWidth="1.4" />
      ) : shape === "triangle" ? (
        <polygon points="8,1.8 14.5,13.8 1.5,13.8" fill={colorCss} stroke="var(--surface)" strokeWidth="1.3" />
      ) : shape === "hexagon" ? (
        <polygon points="8,1.5 13.8,4.8 13.8,11.2 8,14.5 2.2,11.2 2.2,4.8" fill={colorCss} stroke="var(--surface)" strokeWidth="1.2" />
      ) : shape === "cross" ? (
        <path
          d="M6.2,1.8 H9.8 V6.2 H14.2 V9.8 H9.8 V14.2 H6.2 V9.8 H1.8 V6.2 H6.2 Z"
          fill={colorCss}
          stroke="var(--surface)"
          strokeWidth="1.1"
        />
      ) : (
        <circle cx="8" cy="8" r="5" fill="var(--surface)" stroke={colorCss} strokeWidth="3" />
      )}
    </svg>
  );
}
