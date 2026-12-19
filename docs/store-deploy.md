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

## 2. Carpetas: no hay que crear nada

En Hostinger (vista por FTP/Cyberduck) el sitio está en `/domains/belvicto.com/public_html`.
El backend crea solo, la primera vez que se usa:

- `/domains/belvicto.com/store_data/` → la base de datos (`store.sqlite`, más `-wal` y `-shm`).
  Queda **al lado** de `public_html`, no dentro, así que nadie la puede descargar desde la web.
- `/domains/belvicto.com/public_html/uploads/store/` → las fotos de los productos.

## 3. Archivo de configuración

En `public_html/api/store/` (llega con el build), copia `config.sample.php` como `config.php`
**en esa misma carpeta** y cambia solo una línea:

```php
'admin_password_hash' => '$2y$...la línea del paso 1...',
```

Las rutas ya vienen relativas (`dirname(__DIR__, 3)` = `/domains/belvicto.com`), así que no hay
que escribir `/home/uXXXX`. Ojo: este `config.php` es distinto del que ya existe en la raíz de
`public_html` (ese es el del formulario de contacto); no los mezcles.

Con Cyberduck: descarga `config.sample.php`, edítalo en tu PC (VS Code o Notepad, da igual),
guárdalo como `config.php` y súbelo a `public_html/api/store/`.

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

## Importar productos desde Mercado Libre

1. En `/admin/tienda` toca **Importar de Mercado Libre**. La primera vez, arrastra el botón
   **Enviar a Belvicto** a la barra de favoritos de Chrome (Ctrl+Shift+B la muestra).
2. Pega el enlace de tu publicación y toca **Abrir en Mercado Libre**.
3. En la pestaña de Mercado Libre toca el favorito **Enviar a Belvicto**. Si Mercado Libre pide
   iniciar sesión, inicia sesión primero y vuelve a tocarlo.
4. Revisa la vista previa en el admin y toca **Crear producto**: queda inactivo, con sus fotos.
   Ponle categoría, revisa y actívalo.

Si alguna foto no se descarga, el admin dice cuál; súbela a mano desde el editor.
Si Mercado Libre cambia su página y falta algún dato, la vista previa lo muestra en "No encontrado".
