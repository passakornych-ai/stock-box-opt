  const handleNavigateWithPopup = async (
    targetHref: string,
    title: string,
    subtitle: string,
    accent: PopupAccent,
    prefetchTable?: 'stock_box' | 'class_damage'
  ) => {
    if (loadingPopup.open) return
    setLoadingPopup({ open: true, title, subtitle, accent })

    try {
      const tasks: Array<PromiseLike<unknown>> = [
        new Promise((resolve) => setTimeout(resolve, 250)),
      ]
      if (prefetchTable) {
        tasks.unshift(
          supabase.from(prefetchTable).select('*', { count: 'exact', head: true })
        )
      }
      await Promise.all(tasks)
    } catch {
      // หากเช็กข้อมูลไม่สำเร็จ ยังสามารถนำทางไปยังหน้าปลายทางได้ตามปกติ
    }

    router.push(targetHref)
    setTimeout(() => {
      resetLoadingPopup()
    }, 1500)
  }
