'use client';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Layout, LayoutContent } from '@astryxdesign/core/Layout';
import { Button } from '@astryxdesign/core/Button';
import './modals.css';

interface Props {
  open: boolean;
  itemName: string;
  productName: string;
  onClose: () => void;
}

const SITES = [
  { name: '쿠팡', url: (q: string) => `https://www.coupang.com/np/search?q=${encodeURIComponent(q)}` },
  { name: '다나와', url: (q: string) => `https://search.danawa.com/dsearch.php?query=${encodeURIComponent(q)}` },
  { name: '네이버쇼핑', url: (q: string) => `https://search.shopping.naver.com/search/all?query=${encodeURIComponent(q)}` },
];

export default function PriceCompareModal({ open, itemName, productName, onClose }: Props) {
  return (
    <Dialog isOpen={open} onOpenChange={o => { if (!o) onClose(); }} width={320}>
      <Layout
        header={<DialogHeader title={productName} subtitle={itemName} onOpenChange={o => { if (!o) onClose(); }} />}
        content={
          <LayoutContent>
            <div className="dlg-links">
              {SITES.map(site => (
                <Button
                  key={site.name}
                  variant="secondary"
                  size="lg"
                  width="100%"
                  label={`${site.name}에서 검색`}
                  href={site.url(productName)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={onClose}
                />
              ))}
            </div>
          </LayoutContent>
        }
      />
    </Dialog>
  );
}
