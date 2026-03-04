"use client";

export default function HistoryGallery({ rooms, currentRoomIndex, onSelect }) {
    if (!rooms || rooms.length === 0) return null;

    return (
        <div className="history-section">
            <div className="history-header">
                <span className="history-icon">🗺️</span>
                <h3>탐험 히스토리</h3>
                <span className="room-count">{rooms.length}개의 공간</span>
            </div>
            <div className="history-gallery">
                {rooms.map((room, index) => (
                    <div key={room.id} className="history-item-wrapper">
                        <button
                            className={`history-item ${index === currentRoomIndex ? "active" : ""}`}
                            onClick={() => onSelect(index)}
                            title={room.concept}
                        >
                            <div className="history-thumbnail">
                                <img
                                    src={room.imageUrl || `data:${room.mimeType || "image/png"};base64,${room.imageBase64}`}
                                    alt={`방 ${index + 1}: ${room.concept}`}
                                />
                                <div className="history-overlay">
                                    <span className="room-number">#{index + 1}</span>
                                </div>
                            </div>
                            <div className="history-label">
                                <span className="history-concept">{room.concept}</span>
                            </div>
                        </button>
                        {index < rooms.length - 1 && (
                            <div className="history-connector">
                                <span>→</span>
                            </div>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
}
