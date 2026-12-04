import { ImageResponse } from 'next/og';

export const alt = 'Learn Vault Spot | Digital Bookstore & Blog';
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          height: '100%',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#FAF7F0',
          padding: '64px 72px',
          color: '#18181b',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            fontSize: 28,
            fontWeight: 700,
            letterSpacing: '-0.02em',
          }}
        >
          <span>Learn Vault Spot</span>
          <span style={{ color: '#a1a1aa', fontWeight: 400 }}>• Bookstore & Blog</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '960px' }}>
          <div
            style={{
              fontSize: 64,
              fontWeight: 800,
              lineHeight: 1.1,
              letterSpacing: '-0.03em',
            }}
          >
            Knowledge is a vault. Unlock yours immediately.
          </div>
          <div style={{ fontSize: 28, color: '#52525b', lineHeight: 1.4 }}>
            Curated digital ebooks and expert articles on Education, Wealth, Health, and Relationships.
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: 22,
            color: '#71717a',
            borderTop: '2px solid #e4e4e7',
            paddingTop: '24px',
          }}
        >
          <span>Instant PDF Downloads • No Accounts Required</span>
          <span>Education • Wealth • Health • Relationships</span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
