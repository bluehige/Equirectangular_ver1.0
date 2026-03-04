"use client";

import { useEffect, useRef, useCallback } from "react";

export default function PanoramaViewer({ imageSrc, onPointSelect, selectedPoint }) {
    const containerRef = useRef(null);
    const viewerRef = useRef(null);
    const markersPluginRef = useRef(null);

    const initViewer = useCallback(async () => {
        if (!containerRef.current || !imageSrc) return;

        const { Viewer } = await import("@photo-sphere-viewer/core");
        await import("@photo-sphere-viewer/core/index.css");

        const { MarkersPlugin } = await import("@photo-sphere-viewer/markers-plugin");
        await import("@photo-sphere-viewer/markers-plugin/index.css");

        if (viewerRef.current) {
            try {
                viewerRef.current.setPanorama(imageSrc);
                // Clear existing markers when panorama changes
                if (markersPluginRef.current) {
                    markersPluginRef.current.clearMarkers();
                }
                return;
            } catch {
                viewerRef.current.destroy();
                viewerRef.current = null;
                markersPluginRef.current = null;
            }
        }

        if (!viewerRef.current) {
            const viewer = new Viewer({
                container: containerRef.current,
                panorama: imageSrc,
                defaultYaw: 0,
                defaultPitch: 0,
                navbar: ["zoom", "move", "fullscreen"],
                loadingTxt: "360° 파노라마 로딩 중...",
                touchmoveTwoFingers: false,
                mousewheelCtrlKey: false,
                plugins: [
                    [MarkersPlugin, {}],
                ],
            });

            const markers = viewer.getPlugin(MarkersPlugin);
            markersPluginRef.current = markers;

            // Click handler for point selection
            viewer.addEventListener("click", (e) => {
                if (!e.data || e.data.rightclick) return;

                const { yaw, pitch } = e.data;
                const yawDeg = (yaw * 180) / Math.PI;
                const pitchDeg = (pitch * 180) / Math.PI;
                const direction = getDirectionLabel(yawDeg, pitchDeg);

                // Clear previous markers and add new one
                markers.clearMarkers();
                markers.addMarker({
                    id: "selected-point",
                    position: { yaw, pitch },
                    html: '<div class="marker-pin"><div class="marker-pin-icon">📍</div><div class="marker-pin-ring"></div></div>',
                    anchor: "bottom center",
                    tooltip: {
                        content: `${direction} (${Math.round(yawDeg * 10) / 10}°, ${Math.round(pitchDeg * 10) / 10}°)`,
                        position: "top center",
                    },
                    size: { width: 48, height: 58 },
                });

                if (onPointSelect) {
                    onPointSelect({
                        yaw,
                        pitch,
                        yawDeg: Math.round(yawDeg * 10) / 10,
                        pitchDeg: Math.round(pitchDeg * 10) / 10,
                        direction,
                    });
                }
            });

            viewerRef.current = viewer;
        }
    }, [imageSrc, onPointSelect]);

    // Update marker when selectedPoint changes externally (e.g., cleared)
    useEffect(() => {
        if (!markersPluginRef.current) return;
        if (!selectedPoint) {
            markersPluginRef.current.clearMarkers();
        }
    }, [selectedPoint]);

    useEffect(() => {
        if (imageSrc) {
            initViewer();
        }

        return () => {
            if (viewerRef.current) {
                viewerRef.current.destroy();
                viewerRef.current = null;
                markersPluginRef.current = null;
            }
        };
    }, [imageSrc, initViewer]);

    if (!imageSrc) {
        return (
            <div className="viewer-placeholder">
                <div className="placeholder-content">
                    <div className="placeholder-icon">🌐</div>
                    <h2>360° 공간 뷰어</h2>
                    <p>아래에서 공간 컨셉을 입력하고 첫 번째 공간을 생성하세요</p>
                </div>
            </div>
        );
    }

    return (
        <div className="viewer-wrapper">
            <div ref={containerRef} className="panorama-container" />
            {selectedPoint && (
                <div className="point-indicator">
                    <span className="point-dot">📍</span>
                    <span className="point-info">
                        {selectedPoint.direction} ({selectedPoint.yawDeg}°, {selectedPoint.pitchDeg}°)
                    </span>
                    <span className="point-hint">이 방향을 중심으로 다음 공간 생성</span>
                </div>
            )}
            {!selectedPoint && imageSrc && (
                <div className="click-hint-overlay">
                    <span>🖱️ 파노라마를 클릭하면 연결 지점을 선택할 수 있습니다</span>
                </div>
            )}
        </div>
    );
}

function getDirectionLabel(yawDeg, pitchDeg) {
    let y = ((yawDeg % 360) + 360) % 360;

    let horizontal = "";
    if (y >= 337.5 || y < 22.5) horizontal = "정면";
    else if (y >= 22.5 && y < 67.5) horizontal = "우측 앞";
    else if (y >= 67.5 && y < 112.5) horizontal = "우측";
    else if (y >= 112.5 && y < 157.5) horizontal = "우측 뒤";
    else if (y >= 157.5 && y < 202.5) horizontal = "뒤";
    else if (y >= 202.5 && y < 247.5) horizontal = "좌측 뒤";
    else if (y >= 247.5 && y < 292.5) horizontal = "좌측";
    else if (y >= 292.5 && y < 337.5) horizontal = "좌측 앞";

    let vertical = "";
    if (pitchDeg > 30) vertical = " 위";
    else if (pitchDeg < -30) vertical = " 아래";

    return horizontal + vertical;
}
