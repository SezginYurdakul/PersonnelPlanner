<?php

return [

    'locked' => 'Bu plan kilitli; şu anki durumunda düzenlenemez.',
    'submit_only_draft' => 'Yalnızca taslak bir plan onaya gönderilebilir.',
    'approve_only_proposed' => 'Yalnızca onaya sunulmuş bir plan onaylanabilir.',
    'another_approved' => 'Bu hafta için başka bir plan zaten onaylandı. Bunu onaylamadan önce onu reddedin veya silin.',
    'reject_only_proposed' => 'Yalnızca onaya sunulmuş bir plan reddedilebilir.',
    'unlock_only_approved' => 'Yalnızca onaylanmış bir planın kilidi açılabilir.',
    'delete_proposed' => 'Onaya sunulmuş bir plan silinemez; önce reddedin.',
    'delete_approved' => 'Onaylanmış bir plan silinemez.',
    'unfilled_mandatory' => 'Bu planda doldurulması zorunlu boş istasyonlar var; onaylanamaz.',
    'leave_conflicts' => 'Bu plan onaylı izinde olan veya hastalık bildiren çalışanlara görev veriyor; onaylanamaz.',

    'role_other_line' => 'Bu rol, atamanın hattından farklı bir hatta ait.',
    'overlapping_station' => 'Bu çalışanın o gün çakışan bir istasyon ataması zaten var.',
    'overlapping_flexible' => 'Bu çalışanın o gün çakışan esnek saatli bir ataması zaten var.',
    'task_needs_station' => 'Ek görev için aynı çalışanın aynı gün çakışan bir istasyon ataması olmalı.',

    'regenerate_locked' => 'Bu plan kilitli; şu anki durumunda yeniden oluşturulamaz.',
    'regenerate_approved' => 'Bu plan daha önce onaylandı; yalnızca elle düzenlenebilir, yeniden oluşturulamaz.',
    'run_unknown' => 'Bu oluşturma işlemi bulunamadı veya süresi doldu.',
    'generate_failed' => 'Plan oluşturulamadı. Lütfen tekrar deneyin.',

    'planner_unavailable' => 'Vardiya planlayıcısı kullanılamıyor, bu yüzden plan oluşturulmadı: :reason. Bir dakika sonra tekrar deneyin; sorun sürerse planlayıcı servisinin kontrol edilmesi gerekir.',
    'planner_not_configured' => 'planlayıcı servisi yapılandırılmamış (PLANNER_URL)',
    'planner_unreachable' => 'planlayıcı servisine ulaşılamadı veya zamanında yanıt vermedi',
    'planner_error' => 'planlayıcı servisi hata döndürdü (:status)',
    'planner_error_message' => 'planlayıcı servisi hata döndürdü (:status: :message)',

    'rule_max_weekly_hours' => 'Haftalık saat sınırı :hours saat aşılır',
    'rule_rest_before' => 'Önceki vardiyadan bu yana yalnızca :hours saat dinlenme',
    'rule_rest_after' => 'Sonraki vardiyaya kadar yalnızca :hours saat dinlenme',

    'not_qualified_for' => ':role için yetkin değil',
    'not_qualified' => 'Bu rol için yetkin değil',
    'excluded_from' => ':role görevinden hariç tutulmuş',
    'excluded' => 'Bu rolden hariç tutulmuş',
    'unavailable_slot' => 'Bu gün/vardiya için müsait değil olarak işaretli',
    'needs_times' => 'Bu rol için başlangıç ve bitiş saati gerekli.',

];
