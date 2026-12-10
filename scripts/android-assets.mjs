import {writeFile,copyFile,readdir} from 'node:fs/promises';
const res='android/app/src/main/res';
const foreground=`<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108"><path android:fillColor="#143d32" android:pathData="M0,0h108v108h-108z"/><path android:fillColor="#ffffff" android:pathData="M30,82L43,26h22l13,56h-17l-7,-37l-7,37z"/><path android:fillColor="#143d32" android:pathData="M52,55h4v8h-4zM52,70h4v8h-4z"/><path android:fillColor="#c9e8b4" android:pathData="M68,35h10v-6l12,11l-12,11v-6h-10z"/></vector>`;
await writeFile(`${res}/drawable/roadsaathi_mark.xml`,foreground);
const adaptive='<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@android:color/black"/><foreground android:drawable="@drawable/roadsaathi_mark"/></adaptive-icon>';
await writeFile(`${res}/mipmap-anydpi-v26/ic_launcher.xml`,adaptive);
await writeFile(`${res}/mipmap-anydpi-v26/ic_launcher_round.xml`,adaptive);
for(const directory of await readdir(res))if(/^mipmap-(?:mdpi|hdpi|xhdpi|xxhdpi|xxxhdpi)$/.test(directory)){
  await copyFile('public/icons/icon-192.png',`${res}/${directory}/ic_launcher.png`);
  await copyFile('public/icons/icon-192.png',`${res}/${directory}/ic_launcher_round.png`);
}
console.log('RoadSaathi launcher assets installed.');
