"use client";

import { useState } from "react";
import ResolutionSelector from "./ResolutionSelector";
import ImageUploader from "./ImageUploader";

export default function ChainForm({ onGenerate, resolution, onResolutionChange, isGenerating, disabled, selectedPoint, onClearPoint }) {
    const [concept, setConcept] = useState("");
    const [uploadedImage, setUploadedImage] = useState(null);

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!concept.trim() || isGenerating || disabled) return;
        onGenerate({
            mode: "chain",
            concept: concept.trim(),
            uploadedImage,
            selectedPoint,
        });
        setConcept("");
        setUploadedImage(null);
    };

    return (
        <form className="form-card chain-form" onSubmit={handleSubmit}>
            <div className="form-header">
                <span className="form-icon">🚪</span>
                <h2>다음 공간으로 연결하기</h2>
            </div>
            <p className="form-description">
                뷰어를 클릭하여 연결 지점을 선택하거나, 현재 공간 전체를 참조하여 다음 공간을 생성합니다
            </p>

            {selectedPoint && (
                <div className="selected-point-card">
                    <div className="selected-point-info">
                        <span className="point-badge">📍 연결 지점 선택됨</span>
                        <span className="point-direction">{selectedPoint.direction}</span>
                        <span className="point-coords">
                            Yaw: {selectedPoint.yawDeg}° / Pitch: {selectedPoint.pitchDeg}°
                        </span>
                    </div>
                    <button
                        type="button"
                        className="btn-clear-point"
                        onClick={onClearPoint}
                        disabled={isGenerating}
                    >
                        ✕ 해제
                    </button>
                </div>
            )}

            <div className="form-group">
                <label htmlFor="nextConcept">다음 공간 컨셉</label>
                <textarea
                    id="nextConcept"
                    value={concept}
                    onChange={(e) => setConcept(e.target.value)}
                    placeholder="예: 열대 우림 속 숨겨진 고대 사원, 덩굴이 기둥을 감싸고 신비로운 빛이 천장에서 내려온다..."
                    rows={3}
                    disabled={isGenerating || disabled}
                />
            </div>

            <div className="form-group">
                <label>추가 참고 이미지 (선택사항)</label>
                <ImageUploader
                    onImageSelect={setUploadedImage}
                    disabled={isGenerating || disabled}
                    label="다음 공간 스타일 참고 이미지를 업로드하세요"
                />
            </div>

            <div className="form-group">
                <label>이미지 해상도</label>
                <ResolutionSelector
                    resolution={resolution}
                    onChange={onResolutionChange}
                    disabled={isGenerating}
                />
            </div>

            <button
                type="submit"
                className="btn-primary btn-chain"
                disabled={!concept.trim() || isGenerating || disabled}
            >
                {isGenerating ? (
                    <>
                        <span className="spinner" />
                        다음 공간을 생성하고 있습니다...
                    </>
                ) : selectedPoint ? (
                    <>📍 선택한 지점에서 다음 공간 연결하기</>
                ) : (
                    <>🔗 다음 공간 연결하기</>
                )}
            </button>
        </form>
    );
}
