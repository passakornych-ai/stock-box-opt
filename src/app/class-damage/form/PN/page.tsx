'use client'

import ClassDamageFormView from '@/components/ClassDamageFormView'

export default function ClassDamagePnPage() {
  return (
    <ClassDamageFormView 
      category="PN" 
      backHref="/center"
      backLabel="กลับหน้า Center"
    />
  )
}
