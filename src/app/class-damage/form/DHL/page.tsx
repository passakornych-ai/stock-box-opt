'use client'

import ClassDamageFormView from '@/components/ClassDamageFormView'

export default function ClassDamageDhlPage() {
  return (
    <ClassDamageFormView 
      category="DHL" 
      backHref="/center"
      backLabel="กลับหน้า Center"
    />
  )
}
