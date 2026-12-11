import './globals.css';
import {LocaleProvider} from '@/components/locale';
export const metadata={title:'BetNext · локальный проект',description:'Локальные профили, бонусы и панель управления.'};
export default function RootLayout({children}){
  return <html lang="ru" suppressHydrationWarning><head><link rel="stylesheet" href="/assets/source-font.css"/></head><body><LocaleProvider>{children}</LocaleProvider></body></html>;
}
