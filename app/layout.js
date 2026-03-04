import "./globals.css";

export const metadata = {
  title: "360° 공간 무한 연결 빌더",
  description: "AI가 만드는 360° 파노라마 공간을 탐험하고, 문을 열어 새로운 세계를 연결하세요. Gemini AI 기반 Equirectangular 파노라마 생성 및 뷰어.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="ko">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        {children}
      </body>
    </html>
  );
}
