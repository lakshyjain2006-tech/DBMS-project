# Deploy Connectly on Railway

Use one Docker web service for React and Express, one private MySQL service with a volume, and one private bucket for contact photos. A fresh deployment starts with an empty address book. The sign-in page can create a demo workspace with 100 sample contacts on demand. [Railway Free plan](https://docs.railway.com/pricing/free-plan)

## Initialize MySQL

1. Add a MySQL service to a new Railway project. Keep the database on the project's private network and keep its volume attached. [Railway MySQL](https://docs.railway.com/databases/mysql)
2. Link the Railway CLI to the project from the repository root and open an administrator session with `railway connect MySQL --ssh`. Run `SOURCE database/schema.sql` at the MySQL prompt to install the schema on the new database. [Railway database CLI](https://docs.railway.com/cli/connect)
3. Make a temporary copy of [app-user.sql](../database/app-user.sql) and change each `'connectly_app'@'localhost'` to `'connectly_app'@'%'`. Run the copy in the same administrator session and store the generated app password in the web service's variables.
4. Read MySQL's RSA public key from the database container with `railway ssh --service MySQL -- cat /var/lib/mysql/public_key.pem`. Set `DB_SERVER_PUBLIC_KEY_PEM` to the complete PEM. For a MySQL service that provides TLS with a trusted CA and a matching server hostname, supply the CA file using `DB_SSL_CA`. [Railway SSH](https://docs.railway.com/cli/ssh)

## Configure the web service

Add a private bucket to the same project. Connect the web service to this GitHub repository so Railway can build the root Dockerfile. Generate an HTTPS domain in the web service's networking settings. [Railway buckets](https://docs.railway.com/storage-buckets) · [Railway domains](https://docs.railway.com/networking/domains)

| Variable | Value |
| --- | --- |
| `DB_HOST`, `DB_PORT` | Private host and port from the MySQL service |
| `DB_NAME`, `DB_USER` | `connectly`, `connectly_app` |
| `DB_PASSWORD` | Generated app-user password |
| `DB_SERVER_PUBLIC_KEY_PEM` | MySQL's pinned public key |
| `JWT_SECRET` | A new secret of at least 32 random bytes |
| `APP_ORIGIN` | Full HTTPS origin, such as `https://connectly-example.up.railway.app` |
| `COOKIE_SECURE` | `true` |
| `TRUST_PROXY_HOPS` | `1` for direct access through Railway's HTTP proxy |
| `PHOTO_BUCKET` | S3 bucket name from the bucket credentials |
| `AWS_ENDPOINT_URL` | S3 endpoint from the bucket credentials |
| `AWS_REGION` | Region from the bucket credentials, usually `auto` |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | Access key and secret from the bucket credentials |
| `AWS_S3_URL_STYLE` | URL style from the bucket credentials |

Generate the JWT secret with `node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"`. Keep secret values in Railway. The Docker image binds to `0.0.0.0` and uses Railway's `PORT`.

Set the health check path to `/`. Connectly starts listening after it can query the MySQL contact view. Deploy, open the HTTPS URL, and use **Try demo account** to check the directory and Live SQL Query. Upload a contact photo to check bucket access. [Railway health checks](https://docs.railway.com/deployments/healthchecks)
