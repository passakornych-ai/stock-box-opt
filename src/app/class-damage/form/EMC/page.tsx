'use client'

import ClassDamageFormView from '@/components/ClassDamageFormView'

export default function ClassDamageEmcPage() {
  return (
    <ClassDamageFormView 
      category="EMC" 
      backHref="/class-damage"
      backLabel="กลับหน้า Center"
    />
  )
}
