# Tiendas: puesta en marcha en Hostinger

Una sola vez, después de subir `dist\apps\web` como siempre.

## 1. Crear la contraseña del administrador (en tu PC)

En PowerShell, desde `C:\Fuentes\belvicto_com\horizons\apps\web`:

```powershell
php tools/store-hash-password.php
```

Escribe la contraseña cuando la pida (mínimo 8 caracteres; usa una larga y única).
Copia la línea que empieza con `$2y$`. Ese texto no es la contraseña, es su huella:
se puede guardar en el servidor sin revelarla.

## 2. Carpeta de datos (fuera de la web)

En el Administrador de archivos de hPanel, en tu carpeta de inicio (la que contiene
`public_html`, normalmente `/home/uXXXXXXXX/`), crea la carpeta `store_data`.
Ahí vivirá la base de datos (`store.sqlite`, más `-wal` y `-shm`). No la pongas dentro de `public_html`.

Para ver la ruta exacta de tu carpeta de inicio: hPanel → Archivos → Administrador de archivos;
la ruta aparece arriba (por ejemplo `/home/u123456789/`).

## 3. Archivo de configuración

En `public_html/api/store/`, copia `config.sample.php` como `config.php` y edítalo:

```php
'db_path'             => '/home/u123456789/store_data/store.sqlite',
'uploads_dir'         => '/home/u123456789/public_html/uploads/store',
'uploads_url'         => '/uploads/store',
'admin_password_hash' => '$2y$...la línea del paso 1...',
'allowed_hosts'       => ['belvicto.com', 'www.belvicto.com'],
```

`config.php` no está en git ni en `dist`, así que las siguientes subidas no lo pisan.

## 4. Comprobar

- `https://belvicto.com/api/store/products.php?store=motor` debe responder `{"ok":true,...}`
  con la lista vacía.
- `https://belvicto.com/admin/tienda`: entra con tu contraseña y carga productos.
- Después de subir una foto, ábrela en el navegador (debe verse) y prueba que
  `https://belvicto.com/uploads/store/x.php` dé 403 o 404.
- Si al subir fotos sale "Error del servidor", revisa en hPanel → PHP que la versión sea
  8.2 o superior y que las extensiones `gd`, `pdo_sqlite` y `fileinfo` estén activas.

## Cuidado en cada actualización

- **No borres `public_html/uploads/store/`** al subir una versión nueva: ahí están las fotos
  de los productos. Sube encima (reemplazar archivos) en lugar de vaciar `public_html`.
- No borres `public_html/api/store/config.php`.
- Respaldo: descarga de vez en cuando `store_data/` completa y `public_html/uploads/store/`.

## Desarrollo local

- Backend: `node tools/php-dev.mjs` (o `store-php` en `.claude/launch.json`), contraseña local `admin`.
- Datos de ejemplo: `tools/store-seed.php --reset` (ver el encabezado del script).
- Front: servidor `web-dev` (Vite en el puerto 3001), que reenvía `/api` y `/uploads` al PHP local.
