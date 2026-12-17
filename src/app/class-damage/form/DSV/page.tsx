'use client'

import ClassDamageFormView from '@/components/ClassDamageFormView'

export default function ClassDamageDsvPage() {
  return (
    <ClassDamageFormView 
      category="DSV" 
      backHref="/class-damage"
      backLabel="กลับหน้า Center"
    />
  )
}
