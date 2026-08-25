import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import Navbar from '@/components/layout/Navbar';
import { TopBarProvider } from '@/components/layout/TopBarContext';
import { UserDataProvider } from '@/components/providers/UserDataProvider';
import { ToastProvider } from '@/components/ui/ToastProvider';
import { getPicturedIngredientIds } from '@/lib/storage';
import './globals.css';

const inter = Inter({
  subsets: ['latin', 'vietnamese'],
  weight: ['300', '400', '500', '600', '700', '800'],
  variable: '--font-inter',
});

export const metadata: Metadata = {
  title: 'Quản Lý Dinh Dưỡng',
  description:
    'Thiết kế chế độ ăn uống lành mạnh, theo dõi nhu cầu calo khuyến nghị theo tiêu chuẩn dinh dưỡng Việt Nam và quản lý thực đơn thông minh.',
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const defaultFamiliarIngredientIds = await getPicturedIngredientIds();

  return (
    <html lang="vi" className={inter.variable}>
      <body>
        <ToastProvider>
          <UserDataProvider defaultFamiliarIngredientIds={defaultFamiliarIngredientIds}>
            <TopBarProvider>
              <Navbar />
              {children}
            </TopBarProvider>
          </UserDataProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
