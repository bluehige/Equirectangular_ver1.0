"use client";

import { useState } from "react";
import ResolutionSelector from "./ResolutionSelector";
import ImageUploader from "./ImageUploader";

export default function InitialForm({ onGenerate, resolution, onResolutionChange, isGenerating }) {
    const [concept, setConcept] = useState("");
    const [doorStyle, setDoorStyle] = useState("");
    const [uploadedImage, setUploadedImage] = useState(null);

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!concept.trim() || isGenerating) return;
        onGenerate({
            mode: "initial",
            concept: concept.trim(),
            doorStyle: doorStyle.trim() || "standard wooden door",
            uploadedImage,
        });
    };

    return (
        <form className="form-card" onSubmit={handleSubmit}>
            <div className="form-header">
                <span className="form-icon">✨</span>
                <h2>새로운 공간 만들기</h2>
            </div>
            <p className="form-description">
                AI가 당신의 상상을 360° 파노라마 공간으로 만들어 드립니다
            </p>

            <div className="form-group">
                <label htmlFor="concept">공간 컨셉</label>
                <textarea
                    id="concept"
                    value={concept}
                    onChange={(e) => setConcept(e.target.value)}
                    placeholder="예: 고대 이집트 파라오의 황금 보물방, 횃불이 벽면을 비추고 상형문자가 새겨진 벽..."
                    rows={3}
                    disabled={isGenerating}
                />
            </div>

            <div className="form-group">
                <label htmlFor="doorStyle">문의 형태</label>
                <input
                    id="doorStyle"
                    type="text"
                    value={doorStyle}
                    onChange={(e) => setDoorStyle(e.target.value)}
                    placeholder="예: 거대한 석조 아치형 문"
                    disabled={isGenerating}
                />
            </div>

            <div className="form-group">
                <label>참고 이미지 (선택사항)</label>
                <ImageUploader
                    onImageSelect={setUploadedImage}
                    disabled={isGenerating}
                    label="공간 스타일 참고 이미지를 업로드하세요"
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
                className="btn-primary"
                disabled={!concept.trim() || isGenerating}
            >
                {isGenerating ? (
                    <>
                        <span className="spinner" />
                        AI가 공간을 생성하고 있습니다...
                    </>
                ) : (
                    <>🚀 공간 생성하기</>
                )}
            </button>
        </form>
    );
}
