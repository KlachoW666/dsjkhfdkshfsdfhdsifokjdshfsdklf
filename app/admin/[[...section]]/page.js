import {SiteProvider} from '@/components/site-context';
import Admin from '@/components/admin';
export const metadata={title:'BetNext Control · Панель управления'};
export default async function Page({params}){const {section=[]}=await params;return <SiteProvider><Admin section={section[0]||'overview'}/></SiteProvider>}
