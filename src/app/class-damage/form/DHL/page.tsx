'use client'

import ClassDamageFormView from '@/components/ClassDamageFormView'

export default function ClassDamageDhlPage() {
  return (
    <ClassDamageFormView 
      category="DHL" 
      backHref="/class-damage"
      backLabel="กลับหน้า Center"
    />
  )
}
