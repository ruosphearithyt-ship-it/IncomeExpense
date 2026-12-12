# កម្មវិធី កត់ត្រា (ចំណូល-ចំណាយ) — Android APK Project (Capacitor + SheetJS)

គម្រោងនេះបង្កើតឡើងដោយប្រើ **Capacitor + HTML/CSS/JS + SheetJS (`xlsx`)** ដើម្បីដំណើរការ **Offline 100%** លើ Android និងអាច **Export / Import ឯកសារ `.xlsx`** បាន។

## មុខងារសំខាន់ៗ
- **កត់ត្រា (ចំណូល-ចំណាយ)**៖ រើសថ្ងៃទីពី Date Picker, រើសមុខទំនិញ (`P01`–`P15`), កូដ/ឯកតាស្វ័យប្រវត្តិ, តម្លៃរាយអាចរើសឬកែបាន, គណនាសរុបភ្លាមៗ និងតម្រៀបថ្ងៃទីពីចាស់ទៅថ្មីដោយស្វ័យប្រវត្តិ។
- **សង្ខេបតាមមុខទំនិញ**៖ តម្រងកាលបរិច្ឆេទ (ចាប់ពីថ្ងៃទី–ដល់ថ្ងៃទី) តារាងសរុប និងក្រាហ្វិក SVG ប្រៀបធៀប ចំណូល vs ចំណាយ។
- **បញ្ជីតម្លៃទំនិញ**៖ កែឈ្មោះ ឯកតា និងតម្លៃស្តង់ដារ (`P01`–`P15`)។
- **Export / Import Excel (`.xlsx`)**៖ នាំចេញជាឯកសារ Excel ៣ សន្លឹក (`កត់ត្រា (ចំណូល-ចំណាយ)`, `សង្ខេបតាមមុខទំនិញ`, `បញ្ជីតម្លៃទំនិញ`) ដោយប្រើ SheetJS Offline។

## របៀប Build ជា `.apk`
### វិធីទី ១៖ ប្រើ Android Studio (លើកុំព្យូទ័រ)
1. បើក **Android Studio** -> **Open** -> ជ្រើសរើសថត `android/`
2. រង់ចាំ Gradle Sync រួចរាល់
3. ចុច **Build -> Build Bundle(s) / APK(s) -> Build APK(s)**
4. ឯកសារ APK នឹងចេញនៅ `android/app/build/outputs/apk/debug/app-debug.apk`

### វិធីទី ២៖ ប្រើ GitHub Actions (មិនបាច់ដំឡើង Android Studio)
- Push គម្រោងនេះទៅ GitHub រួចចូល **Actions -> Build Android APK** ដើម្បីទាញយក `khmer-ledger-debug-apk`។
