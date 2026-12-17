'use client'

import Script from 'next/script'
import type { ReactNode } from 'react'
import { ProductPromotionPopup } from '@/components/product-promotion-popup'
import { normalizeProductPromotionSettings } from '@/lib/product-promotion'
import type { PublicSiteSettings } from '@/lib/public-settings'

export function PublicIntegrations({
  settings,
  children,
}: {
  settings: PublicSiteSettings
  children: ReactNode
}) {
  const productSettings = settings.product_promotion ?? normalizeProductPromotionSettings()

  return (
    <>
      {children}
      {productSettings ? <ProductPromotionPopup settings={productSettings} /> : null}
      {productSettings?.gumroadUrl ? (
        <Script
          id="promptavero-gumroad-overlay"
          src="https://gumroad.com/js/gumroad.js"
          strategy="lazyOnload"
        />
      ) : null}
    </>
  )
}
