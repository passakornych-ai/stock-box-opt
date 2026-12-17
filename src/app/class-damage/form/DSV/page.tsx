'use client'

import ClassDamageFormView from '@/components/ClassDamageFormView'

export default function ClassDamageDsvPage() {
  return (
    <ClassDamageFormView 
      category="DSV" 
      backHref="/center"
      backLabel="กลับหน้า Center"
    />
  )
}
