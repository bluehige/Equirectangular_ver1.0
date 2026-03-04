"use client";

// Gemini 3.1 Flash Image supported aspect ratios and size tiers
const RESOLUTIONS = [
    // --- 21:9 (Equirectangular / Ultra-wide Panorama) ---
    { label: "🌐 360° 저화질 (빠름)", aspectRatio: "21:9", imageSize: "0.5K", group: "panorama" },
    { label: "🌐 360° 표준", aspectRatio: "21:9", imageSize: "1K", group: "panorama" },
    { label: "🌐 360° 고화질 (2K)", aspectRatio: "21:9", imageSize: "2K", group: "panorama" },
    { label: "🌐 360° 최고화질 (4K)", aspectRatio: "21:9", imageSize: "4K", group: "panorama" },

    // --- 16:9 (Widescreen) ---
    { label: "📺 와이드 저화질", aspectRatio: "16:9", imageSize: "0.5K", group: "wide" },
    { label: "📺 와이드 표준", aspectRatio: "16:9", imageSize: "1K", group: "wide" },
    { label: "📺 와이드 고화질 (2K)", aspectRatio: "16:9", imageSize: "2K", group: "wide" },
    { label: "📺 와이드 최고화질 (4K)", aspectRatio: "16:9", imageSize: "4K", group: "wide" },

    // --- 1:1 (Square) ---
    { label: "⬜ 정사각 저화질", aspectRatio: "1:1", imageSize: "0.5K", group: "square" },
    { label: "⬜ 정사각 표준", aspectRatio: "1:1", imageSize: "1K", group: "square" },
    { label: "⬜ 정사각 고화질 (2K)", aspectRatio: "1:1", imageSize: "2K", group: "square" },
    { label: "⬜ 정사각 최고화질 (4K)", aspectRatio: "1:1", imageSize: "4K", group: "square" },

    // --- 4:3 (Standard) ---
    { label: "🖥️ 표준(4:3) 저화질", aspectRatio: "4:3", imageSize: "0.5K", group: "standard" },
    { label: "🖥️ 표준(4:3) 표준", aspectRatio: "4:3", imageSize: "1K", group: "standard" },
    { label: "🖥️ 표준(4:3) 고화질 (2K)", aspectRatio: "4:3", imageSize: "2K", group: "standard" },

    // --- 3:2 (Photo) ---
    { label: "📷 포토(3:2) 저화질", aspectRatio: "3:2", imageSize: "0.5K", group: "photo" },
    { label: "📷 포토(3:2) 표준", aspectRatio: "3:2", imageSize: "1K", group: "photo" },
    { label: "📷 포토(3:2) 고화질 (2K)", aspectRatio: "3:2", imageSize: "2K", group: "photo" },

    // --- 9:16 (Portrait / Mobile) ---
    { label: "📱 세로(9:16) 저화질", aspectRatio: "9:16", imageSize: "0.5K", group: "portrait" },
    { label: "📱 세로(9:16) 표준", aspectRatio: "9:16", imageSize: "1K", group: "portrait" },
    { label: "📱 세로(9:16) 고화질 (2K)", aspectRatio: "9:16", imageSize: "2K", group: "portrait" },

    // --- 3:4 (Portrait Standard) ---
    { label: "🖼️ 세로(3:4) 저화질", aspectRatio: "3:4", imageSize: "0.5K", group: "portrait-std" },
    { label: "🖼️ 세로(3:4) 표준", aspectRatio: "3:4", imageSize: "1K", group: "portrait-std" },
];

const GROUP_LABELS = {
    panorama: "🌐 360° 파노라마 (21:9 Equirectangular)",
    wide: "📺 와이드스크린 (16:9)",
    square: "⬜ 정사각형 (1:1)",
    standard: "🖥️ 표준 (4:3)",
    photo: "📷 포토 (3:2)",
    portrait: "📱 세로 모바일 (9:16)",
    "portrait-std": "🖼️ 세로 표준 (3:4)",
};

export default function ResolutionSelector({ resolution, onChange, disabled }) {
    const currentValue = `${resolution.aspectRatio || "21:9"}_${resolution.imageSize || "1K"}`;

    const handleChange = (e) => {
        const [aspectRatio, imageSize] = e.target.value.split("_");
        onChange({ aspectRatio, imageSize });
    };

    // Group resolutions
    const groups = {};
    for (const r of RESOLUTIONS) {
        if (!groups[r.group]) groups[r.group] = [];
        groups[r.group].push(r);
    }

    return (
        <div className="resolution-selector">
            <select
                value={currentValue}
                onChange={handleChange}
                disabled={disabled}
                className="resolution-select"
            >
                {Object.entries(groups).map(([groupKey, items]) => (
                    <optgroup key={groupKey} label={GROUP_LABELS[groupKey]}>
                        {items.map((r) => (
                            <option key={`${r.aspectRatio}_${r.imageSize}`} value={`${r.aspectRatio}_${r.imageSize}`}>
                                {r.label}
                            </option>
                        ))}
                    </optgroup>
                ))}
            </select>
        </div>
    );
}
