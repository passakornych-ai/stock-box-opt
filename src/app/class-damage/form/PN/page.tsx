'use client'

import ClassDamageFormView from '@/components/ClassDamageFormView'

export default function ClassDamagePnPage() {
  return (
    <ClassDamageFormView 
      category="PN" 
      backHref="/class-damage"
      backLabel="กลับหน้า Center"
    />
  )
}
