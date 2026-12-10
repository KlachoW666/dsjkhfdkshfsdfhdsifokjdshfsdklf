import {SiteProvider} from '@/components/site-context';
import Shell from '@/components/shell';
export default function Layout({children}){return <SiteProvider><Shell>{children}</Shell></SiteProvider>}
