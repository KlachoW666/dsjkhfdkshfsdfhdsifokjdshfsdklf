import {notFound} from 'next/navigation';
import {readPage} from '@/lib/pages';
import SourcePage from '@/components/source-page';
export async function generateMetadata({params}){
  const {slug=[]}=await params,p=await readPage('/'+slug.join('/'));
  return {title:(p?.title||'BetNext')+' · локальный проект'};
}
export default async function Page({params}){
  const {slug=[]}=await params,route='/'+slug.join('/');
  const page=await readPage(route);
  if(!page&&!route.startsWith('/info/'))notFound();
  return <SourcePage route={route} html={page?.html||''}/>;
}
