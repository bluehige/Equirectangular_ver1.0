"use client";

import { useState, useCallback } from "react";
import dynamic from "next/dynamic";
import InitialForm from "@/components/InitialForm";
import ChainForm from "@/components/ChainForm";
import HistoryGallery from "@/components/HistoryGallery";

const PanoramaViewer = dynamic(() => import("@/components/PanoramaViewer"), {
  ssr: false,
  loading: () => (
    <div className="viewer-placeholder">
      <div className="placeholder-content">
        <div className="placeholder-icon spinning">🌐</div>
        <h2>뷰어 로딩 중...</h2>
      </div>
    </div>
  ),
});

export default function Home() {
  const [rooms, setRooms] = useState([]);
  const [currentRoomIndex, setCurrentRoomIndex] = useState(-1);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState(null);
  const [resolution, setResolution] = useState({ aspectRatio: "21:9", imageSize: "1K" });
  const [selectedPoint, setSelectedPoint] = useState(null);
  const [saveStatus, setSaveStatus] = useState(null);

  const currentRoom = currentRoomIndex >= 0 ? rooms[currentRoomIndex] : null;
  const currentImageSrc = currentRoom
    ? (currentRoom.imageUrl || `data:${currentRoom.mimeType || "image/png"};base64,${currentRoom.imageBase64}`)
    : null;

  const handleGenerate = useCallback(
    async ({ mode, concept, doorStyle, uploadedImage, selectedPoint: point }) => {
      setIsGenerating(true);
      setError(null);

      try {
        const body = {
          mode,
          concept,
          doorStyle,
          resolution,
        };

        // For chain mode, include the current room's image as reference
        if (mode === "chain" && currentRoom && currentRoom.imageBase64) {
          body.referenceImageBase64 = `data:${currentRoom.mimeType || "image/png"};base64,${currentRoom.imageBase64}`;
        }

        // Pass current room count for filename generation
        body.roomCount = rooms.length;

        // Include user-uploaded reference image if provided
        if (uploadedImage) {
          body.uploadedImageBase64 = uploadedImage;
        }

        // Include selected point for directional generation
        if (point) {
          body.selectedPoint = point;
        }

        const response = await fetch("/api/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "이미지 생성에 실패했습니다.");
        }

        const newRoom = {
          id: Date.now(),
          concept,
          doorStyle,
          imageBase64: data.imageBase64,
          imageUrl: data.imageUrl,
          mimeType: data.mimeType,
          prompt: data.prompt,
          savedFile: data.savedFile,
          mode,
        };

        const newRooms = [...rooms, newRoom];
        setRooms(newRooms);
        setCurrentRoomIndex(newRooms.length - 1);
        setSelectedPoint(null);

        if (data.savedFile) {
          setSaveStatus(`✅ ${data.savedFile} 저장됨`);
          setTimeout(() => setSaveStatus(null), 3000);
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setIsGenerating(false);
      }
    },
    [currentRoom, resolution, rooms]
  );

  // autoSaveImage is no longer needed — route.js handles saving automatically

  const handleDownloadCurrent = useCallback(() => {
    if (!currentRoom) return;
    const ext = currentRoom.mimeType?.includes("jpeg") ? "jpg" : "png";
    const link = document.createElement("a");
    link.href = currentRoom.imageUrl || `data:${currentRoom.mimeType || "image/png"};base64,${currentRoom.imageBase64}`;
    link.download = currentRoom.savedFile || `room_${currentRoomIndex + 1}_${currentRoom.concept.slice(0, 20).replace(/\s+/g, "_")}.${ext}`;
    link.click();
  }, [currentRoom, currentRoomIndex]);

  const handleDownloadAll = useCallback(() => {
    rooms.forEach((room, i) => {
      const ext = room.mimeType?.includes("jpeg") ? "jpg" : "png";
      const link = document.createElement("a");
      link.href = room.imageUrl || `data:${room.mimeType || "image/png"};base64,${room.imageBase64}`;
      link.download = room.savedFile || `room_${i + 1}_${room.concept.slice(0, 20).replace(/\s+/g, "_")}.${ext}`;
      setTimeout(() => link.click(), i * 200);
    });
  }, [rooms]);

  const handleSelectRoom = useCallback((index) => {
    setCurrentRoomIndex(index);
    setSelectedPoint(null);
  }, []);

  const handlePointSelect = useCallback((point) => {
    setSelectedPoint(point);
  }, []);

  const handleClearPoint = useCallback(() => {
    setSelectedPoint(null);
  }, []);

  return (
    <main className="app-main">
      <header className="app-header">
        <div className="header-content">
          <h1>
            <span className="header-icon">🌌</span>
            360° 공간 무한 연결 빌더
          </h1>
          <p className="header-subtitle">
            AI가 만드는 360° 파노라마 공간을 탐험하고, 원하는 지점을 클릭해 새로운 세계를 연결하세요
          </p>
        </div>
      </header>

      <section className="viewer-section">
        <PanoramaViewer
          imageSrc={currentImageSrc}
          onPointSelect={handlePointSelect}
          selectedPoint={selectedPoint}
        />
        {currentRoom && (
          <div className="viewer-info">
            <span className="viewer-room-badge">방 #{currentRoomIndex + 1}</span>
            <span className="viewer-concept">{currentRoom.concept}</span>
            <div className="viewer-actions">
              <button className="btn-download-sm" onClick={handleDownloadCurrent} title="현재 이미지 다운로드">
                💾 다운로드
              </button>
              {rooms.length > 1 && (
                <button className="btn-download-sm btn-download-all" onClick={handleDownloadAll} title="전체 이미지 다운로드">
                  📥 전체저장
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {saveStatus && (
        <div className="save-toast">{saveStatus}</div>
      )}

      {error && (
        <div className="error-banner">
          <span>⚠️</span>
          <p>{error}</p>
          <button onClick={() => setError(null)}>✕</button>
        </div>
      )}

      <section className="form-section">
        {rooms.length === 0 ? (
          <InitialForm
            onGenerate={handleGenerate}
            resolution={resolution}
            onResolutionChange={setResolution}
            isGenerating={isGenerating}
          />
        ) : (
          <ChainForm
            onGenerate={handleGenerate}
            resolution={resolution}
            onResolutionChange={setResolution}
            isGenerating={isGenerating}
            disabled={currentRoomIndex < 0}
            selectedPoint={selectedPoint}
            onClearPoint={handleClearPoint}
          />
        )}
      </section>

      <section className="gallery-section">
        <HistoryGallery
          rooms={rooms}
          currentRoomIndex={currentRoomIndex}
          onSelect={handleSelectRoom}
        />
      </section>
    </main>
  );
}
