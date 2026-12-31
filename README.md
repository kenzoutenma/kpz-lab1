# Звіт до лабораторної роботи 1. Контейнеризація

| | |
|---|---|
| Студент (ПІБ) | Панка К.Д. |
| Група | ІПЗ-3.02 |
| GitHub | kenzoutenma |
| Дата | 30.12.2026 |

## Варіант

```
LOGIN=kenzoutenma
STACK=node
DEPENDENCY=express
SINGLE_BASE=node:22
FINAL_BASE=node:22-slim
APP_PORT=5151
ENV_NAME=KPZ_DELTA
TOKEN=54d6a51c
CHANGE_FIELD=sand
MEM_LIMIT_MB=56
```

## Середовище

| | |
|---|---|
| ОС хоста | macOS 27.2.1 (Apple Silicon, arm64) |
| Docker (Engine / Desktop), версія | Docker Desktop 4.99.0, Engine 29.9.3 |
| Командний рядок (bash / PowerShell) | bash |

---

## Завдання 0. Перевірка середовища

```
Client:
 Version:           29.9.3
 API version:       1.56
 Go version:        go1.26.10
 Git commit:        5457199
 Built:             Tue Nov  3 21:41:57 2026
 OS/Arch:           darwin/arm64
 Context:           desktop-linux

Server: Docker Desktop 4.99.0 (245822)
 Engine:
  Version:          29.9.3
  API version:      1.56 (minimum version 1.40)
  Go version:       go1.26.10
  Git commit:       70efc0e
  Built:            Tue Nov  3 21:41:25 2026
  OS/Arch:          linux/arm64
  Experimental:     false
 containerd:
  Version:          v2.4.2
  GitCommit:        b7a25261e029d68978bbf290df0a62fc819b3c51
 runc:
  Version:          1.5.2
  GitCommit:        v1.5.2-0-g29dd3dc2
 docker-init:
  Version:          0.19.0
  GitCommit:        de40ad0
```

| | OS/Arch |
|---|---|
| Client | darwin/arm64 |
| Server | linux/arm64 |

**Пояснення: чому Client і Server мають саме такі значення OS/Arch.**

> Клієнт `docker` є звичайною програмою macOS. Тому Client має значення `darwin/arm64`.
>
> Контейнери потребують механізмів ядра Linux: namespaces і cgroups. У macOS цих механізмів немає. Тому Docker Desktop запускає віртуальну машину з Linux. Демон Docker (Server) працює в цій віртуальній машині. Тому Server має значення `linux`.
>
> Архітектура в обох однакова: `arm64`. Віртуальна машина працює на тому самому процесорі Apple Silicon без емуляції.

## Завдання 1. Контейнер зсередини і ззовні

```
$ docker run -d --name probe alpine:3.20 sleep 3600
Unable to find image 'alpine:3.20' locally
3.20: Pulling from library/alpine
3f26bc2dec0b: Pulling fs layer
cee42a41056b: Download complete
8b093306b817: Download complete
3f26bc2dec0b: Download complete
3f26bc2dec0b: Pull complete
Digest: sha256:d9e853e87e55526f6b2917df91a2115c36dd7c696a35be12163d44e6e2a4b6bc
Status: Downloaded newer image for alpine:3.20
6f67d8c67f369c871ecfddf09c2cee73e74c874472e2a8d86670aaa6f3ec08e6
$ docker exec probe ps
PID   USER     TIME  COMMAND
    1 root      0:00 sleep 3600
    7 root      0:00 ps
$ docker top probe
UID                 PID                 PPID                C                   STIME               TTY                 TIME                CMD
root                69823               69800               0                   12:36               ?                   00:00:00            sleep 3600
$ docker inspect -f '{{.State.Pid}}' probe
69823
$ docker exec probe hostname
6f67d8c67f36
$ docker ps --filter name=probe
CONTAINER ID   IMAGE         COMMAND        CREATED                  STATUS                  PORTS     NAMES
6f67d8c67f36   alpine:3.20   "sleep 3600"   Less than a second ago   Up Less than a second             probe
$ docker rm -f probe
probe
```

| Джерело | PID процесу sleep |
|---|---|
| `docker exec probe ps` | 1 |
| `docker top probe` | 69823 |
| `docker inspect` | 69823 |

**Пояснення різниці номерів.**

> Контейнер має власний PID namespace. У цьому namespace процес `sleep` запущено першим, тому він має PID 1. Команда `ps` у контейнері показує лише процеси цього namespace.
>
> `docker top` і `docker inspect` показують PID того самого процесу в кореневому namespace. Кореневий namespace належить віртуальній машині Docker Desktop. Там `sleep` є звичайним процесом з PID 69823.
>
> Отже, один процес має різні PID у різних namespace.

**Звідки береться ім'я хоста контейнера.**

> Контейнер має власний UTS namespace. Docker записує в hostname перші 12 символів ID контейнера. Значення `6f67d8c67f36` збігається з початком ID контейнера і з полем `CONTAINER ID` у `docker ps`. Параметр `--hostname` задає інше ім'я.

## Завдання 2. Застосунок і Dockerfile

Посилання на файли: [app/](app/), [Dockerfile](Dockerfile), [.dockerignore](.dockerignore)

```
$ curl http://localhost:8080/
{"token":"54d6a51c","hostname":"30994209ea19"}
```

```
$ docker image ls kpz-app
IMAGE            ID             DISK USAGE   CONTENT SIZE   EXTRA
kpz-app:single   ac76164b107a       1.63GB          402MB   U    
```

```
$ docker history kpz-app:single
IMAGE          CREATED         CREATED BY                                      SIZE      COMMENT
ac76164b107a   8 seconds ago   CMD ["node" "server.js"]                        0B        buildkit.dockerfile.v0
<missing>      8 seconds ago   EXPOSE [5151/tcp]                               0B        buildkit.dockerfile.v0
<missing>      8 seconds ago   COPY app/ ./ # buildkit                         12.3kB    buildkit.dockerfile.v0
<missing>      8 seconds ago   RUN /bin/sh -c npm ci --omit=dev # buildkit     10.1MB    buildkit.dockerfile.v0
<missing>      9 seconds ago   COPY app/package.json app/package-lock.json …   45.1kB    buildkit.dockerfile.v0
<missing>      9 seconds ago   WORKDIR /app                                    8.19kB    buildkit.dockerfile.v0
<missing>      11 days ago     CMD ["node"]                                    0B        buildkit.dockerfile.v0
<missing>      11 days ago     ENTRYPOINT ["docker-entrypoint.sh"]             0B        buildkit.dockerfile.v0
<missing>      11 days ago     COPY docker-entrypoint.sh /usr/local/bin/ # …   20.5kB    buildkit.dockerfile.v0
<missing>      11 days ago     RUN /bin/sh -c set -ex   && export GNUPGHOME…   5.41MB    buildkit.dockerfile.v0
<missing>      11 days ago     ENV YARN_VERSION=1.22.22                        0B        buildkit.dockerfile.v0
<missing>      11 days ago     RUN /bin/sh -c ARCH= && dpkgArch="$(dpkg --p…   210MB     buildkit.dockerfile.v0
<missing>      11 days ago     ENV NODE_VERSION=22.24.0                        0B        buildkit.dockerfile.v0
<missing>      11 days ago     RUN /bin/sh -c groupadd --gid 1000 node   &&…   69.6kB    buildkit.dockerfile.v0
<missing>      11 days ago     RUN /bin/sh -c set -ex;  apt-get update;  ap…   592MB     buildkit.dockerfile.v0
<missing>      11 days ago     RUN /bin/sh -c set -eux;  apt-get update;  a…   200MB     buildkit.dockerfile.v0
<missing>      11 days ago     RUN /bin/sh -c set -eux;  apt-get update;  a…   51.6MB    buildkit.dockerfile.v0
<missing>      12 days ago     # debian.sh --arch 'arm64' out/ 'bookworm' '…   155MB     debuerreotype 0.18
```

**Найбільший шар: яка інструкція, з чого складається.**

> Найбільший шар має розмір 592MB. Його створює інструкція `RUN /bin/sh -c set -ex; apt-get update; ap…` у базовому образі `node:22`. Мій Dockerfile цей шар не створює.
>
> Образ `node:22` побудовано на образі `buildpack-deps:bookworm`. Цей шар встановлює через apt інструменти збірки і dev-пакети. Серед них є `gcc`, `g++`, `make`, `git`, `python3` і заголовкові файли бібліотек у `/usr/include` (48M). Завдання 4 підтверджує цей склад.
>
> Серед моїх інструкцій найбільший шар створює `RUN npm ci --omit=dev` (10.1MB). Цей шар містить каталог `node_modules` з express і його залежностями.

## Завдання 3. Кеш збірки

Посилання: [Dockerfile.bad](Dockerfile.bad)

**Прогноз до сценарію 3.3.**

> Файли `package.json` і `package-lock.json` не змінюються. Тому Docker візьме з кешу кроки `FROM`, `WORKDIR`, `COPY package*.json` і `RUN npm ci`.
>
> Файл `server.js` змінюється. Тому Docker виконає заново лише крок `COPY app/ ./`.

**Прогноз до сценарію 3.4.**

> У `Dockerfile.bad` крок `COPY app/ ./` іде перед кроком `RUN npm ci`. Зміна `server.js` скасовує кеш кроку `COPY app/ ./`. Разом з ним Docker скасовує кеш усіх наступних кроків. Тому Docker виконає `RUN npm ci` заново.
>
> З кешу Docker візьме лише `FROM` і `WORKDIR`.

| № | Кроки з кешу (CACHED) | Кроки виконано | Загальний час, с |
|---|---|---|---|
| 3.1 | 2/5 WORKDIR | 3/5 COPY package*.json, 4/5 RUN npm ci, 5/5 COPY app/ | 1.82 |
| 3.2 | 2/5, 3/5, 4/5, 5/5 | немає | 0.44 |
| 3.3 | 2/5, 3/5, 4/5 | 5/5 COPY app/ | 0.38 |
| 3.4 | 2/4 WORKDIR | 3/4 COPY app/, 4/4 RUN npm ci | 1.57 |

<details><summary>Вивід збірок</summary>

```
$ docker build --no-cache --progress=plain -t kpz-app:single .
#0 building with "desktop-linux" instance using docker driver

#1 [internal] load build definition from Dockerfile
#1 transferring dockerfile: 185B done
#1 DONE 0.0s

#2 [internal] load metadata for docker.io/library/node:22
#2 DONE 0.0s

#3 [internal] load .dockerignore
#3 transferring context: 103B done
#3 DONE 0.0s

#4 [internal] load build context
#4 transferring context: 136B done
#4 DONE 0.0s

#5 [1/5] FROM docker.io/library/node:22@sha256:9e8b1147e80ab337b0f2f41bfac690fea276ca07260da6131096cee403152d63
#5 resolve docker.io/library/node:22@sha256:9e8b1147e80ab337b0f2f41bfac690fea276ca07260da6131096cee403152d63 done
#5 DONE 0.0s

#6 [2/5] WORKDIR /app
#6 CACHED

#7 [3/5] COPY app/package.json app/package-lock.json ./
#7 DONE 0.0s

#8 [4/5] RUN npm ci --omit=dev
#8 0.880 
#8 0.880 added 71 packages, and audited 72 packages in 768ms
#8 0.880 
#8 0.880 18 packages are looking for funding
#8 0.880   run `npm fund` for details
#8 0.881 
#8 0.881 found 0 vulnerabilities
#8 0.881 npm notice
#8 0.881 npm notice New major version of npm available! 10.9.9 -> 12.2.3
#8 0.881 npm notice Changelog: https://github.com/npm/cli/releases/tag/v12.2.3
#8 0.881 npm notice To update run: npm install -g npm@12.2.3
#8 0.881 npm notice
#8 DONE 0.9s

#9 [5/5] COPY app/ ./
#9 DONE 0.0s

#10 exporting to image
#10 exporting layers
#10 exporting layers 0.2s done
#10 exporting manifest sha256:cb8d1cdc2f63da83d22dfe18d1faa23ce309e0f19589aeefc2df474a4404cfaf done
#10 exporting config sha256:3665943f9da049c30fad2eb733e6f058222f632f09283e13f63e07bb347e8fcb done
#10 exporting attestation manifest sha256:f2a4824b969543c6a041f75b3d0065908fd16c6b19824a961db7996d8a11e2d7 done
#10 exporting manifest list sha256:3dd58e264a4d133431d534a9235c5ebdea99033b7e6332463ea58d4ba1e9205f done
#10 naming to docker.io/library/kpz-app:single done
#10 unpacking to docker.io/library/kpz-app:single 0.1s done
#10 DONE 0.3s
TOTAL 1.82 s
```

```
$ docker build --progress=plain -t kpz-app:single .
#0 building with "desktop-linux" instance using docker driver

#1 [internal] load build definition from Dockerfile
#1 transferring dockerfile: 185B done
#1 DONE 0.0s

#2 [internal] load metadata for docker.io/library/node:22
#2 DONE 0.0s

#3 [internal] load .dockerignore
#3 transferring context: 103B 0.0s done
#3 DONE 0.0s

#4 [internal] load build context
#4 transferring context: 136B done
#4 DONE 0.0s

#5 [1/5] FROM docker.io/library/node:22@sha256:9e8b1147e80ab337b0f2f41bfac690fea276ca07260da6131096cee403152d63
#5 resolve docker.io/library/node:22@sha256:9e8b1147e80ab337b0f2f41bfac690fea276ca07260da6131096cee403152d63 done
#5 DONE 0.0s

#6 [2/5] WORKDIR /app
#6 CACHED

#7 [3/5] COPY app/package.json app/package-lock.json ./
#7 CACHED

#8 [4/5] RUN npm ci --omit=dev
#8 CACHED

#9 [5/5] COPY app/ ./
#9 CACHED

#10 exporting to image
#10 exporting layers done
#10 exporting manifest sha256:cb8d1cdc2f63da83d22dfe18d1faa23ce309e0f19589aeefc2df474a4404cfaf done
#10 exporting config sha256:3665943f9da049c30fad2eb733e6f058222f632f09283e13f63e07bb347e8fcb done
#10 exporting attestation manifest sha256:f41ff9db0fb2dd7b326ed2e1c0f2d92e245163c461a82f010d147b63916a7a98
#10 exporting attestation manifest sha256:f41ff9db0fb2dd7b326ed2e1c0f2d92e245163c461a82f010d147b63916a7a98 done
#10 exporting manifest list sha256:b294a4ae61d91539772cbf6a8857cfa39c763504c1f504c8f8c8af0ec30f5d7c done
#10 naming to docker.io/library/kpz-app:single done
#10 unpacking to docker.io/library/kpz-app:single done
#10 DONE 0.1s
TOTAL 0.44 s
```

```
$ docker build --progress=plain -t kpz-app:single .
#0 building with "desktop-linux" instance using docker driver

#1 [internal] load build definition from Dockerfile
#1 transferring dockerfile: 185B done
#1 DONE 0.0s

#2 [internal] load metadata for docker.io/library/node:22
#2 DONE 0.0s

#3 [internal] load .dockerignore
#3 transferring context: 103B done
#3 DONE 0.0s

#4 [internal] load build context
#4 transferring context: 431B done
#4 DONE 0.0s

#5 [1/5] FROM docker.io/library/node:22@sha256:9e8b1147e80ab337b0f2f41bfac690fea276ca07260da6131096cee403152d63
#5 resolve docker.io/library/node:22@sha256:9e8b1147e80ab337b0f2f41bfac690fea276ca07260da6131096cee403152d63 done
#5 DONE 0.0s

#6 [3/5] COPY app/package.json app/package-lock.json ./
#6 CACHED

#7 [2/5] WORKDIR /app
#7 CACHED

#8 [4/5] RUN npm ci --omit=dev
#8 CACHED

#9 [5/5] COPY app/ ./
#9 DONE 0.0s

#10 exporting to image
#10 exporting layers 0.0s done
#10 exporting manifest sha256:1d7c81e499b0c1a0745514334ca71cedbef3119850c64a933c0df6897fb32fbe done
#10 exporting config sha256:37f6b2cef8508ae088b5824e0666870ccc89fe7acaa73e0e77977b4a2fcb96cb done
#10 exporting attestation manifest sha256:1148e0d0be5616eaa5af08d2112e6898c5a7b6869475e1179d9323bcc3691da9 done
#10 exporting manifest list sha256:6b491cf108254f90426d0096b585b52abc74aabf7cf946da842359bef3d48774 done
#10 naming to docker.io/library/kpz-app:single done
#10 unpacking to docker.io/library/kpz-app:single done
#10 DONE 0.0s
TOTAL 0.38 s
```

```
$ docker build --progress=plain -f Dockerfile.bad -t kpz-app:bad .   # друга збірка
#0 building with "desktop-linux" instance using docker driver

#1 [internal] load build definition from Dockerfile.bad
#1 transferring dockerfile: 140B done
#1 DONE 0.0s

#2 [internal] load metadata for docker.io/library/node:22
#2 DONE 0.0s

#3 [internal] load .dockerignore
#3 transferring context: 103B done
#3 DONE 0.0s

#4 [1/4] FROM docker.io/library/node:22@sha256:9e8b1147e80ab337b0f2f41bfac690fea276ca07260da6131096cee403152d63
#4 resolve docker.io/library/node:22@sha256:9e8b1147e80ab337b0f2f41bfac690fea276ca07260da6131096cee403152d63 done
#4 DONE 0.0s

#5 [internal] load build context
#5 transferring context: 432B done
#5 DONE 0.0s

#6 [2/4] WORKDIR /app
#6 CACHED

#7 [3/4] COPY app/ ./
#7 DONE 0.0s

#8 [4/4] RUN npm ci --omit=dev
#8 0.816 
#8 0.816 added 71 packages, and audited 72 packages in 714ms
#8 0.816 
#8 0.816 18 packages are looking for funding
#8 0.816   run `npm fund` for details
#8 0.816 
#8 0.816 found 0 vulnerabilities
#8 0.817 npm notice
#8 0.817 npm notice New major version of npm available! 10.9.9 -> 12.2.3
#8 0.817 npm notice Changelog: https://github.com/npm/cli/releases/tag/v12.2.3
#8 0.817 npm notice To update run: npm install -g npm@12.2.3
#8 0.817 npm notice
#8 DONE 0.9s

#9 exporting to image
#9 exporting layers 0.1s done
#9 exporting manifest sha256:d8705f7ebe8a86cf730482dd18a83197c65b187508854a5f9aaac0e54d11e5df done
#9 exporting config sha256:641936fbe60ffd0204753bdeb56abe1fdc46b941bb4e5207924cbf79d712b0ec done
#9 exporting attestation manifest sha256:d7c7f3a26afdf0d8cc4e0cd533e70700ce8886297928b81ac063e10630e5a7ff done
#9 exporting manifest list sha256:8f43cb4ff39f004eafc2e1a8dfda00e076df99935c25b30c97baf58e71c7eb6b done
#9 naming to docker.io/library/kpz-app:bad done
#9 unpacking to docker.io/library/kpz-app:bad 0.1s done
#9 DONE 0.3s
TOTAL 1.57 s
```

</details>

**Порівняння прогнозу з результатом. Чим пояснюється різниця 3.3 і 3.4.**

> Обидва прогнози збіглися з результатом.
>
> Один результат був неочікуваним. У сценарії 3.1 крок `WORKDIR` має позначку `CACHED`, хоча збірка йде з `--no-cache`. BuildKit не виконує цей крок окремо.
>
> Різниця між 3.3 і 3.4 залежить від порядку інструкцій. Docker скасовує кеш шару, коли змінюється інструкція або вміст скопійованих файлів. Тоді Docker також скасовує кеш усіх наступних шарів.
>
> У `Dockerfile` крок `RUN npm ci` іде після копіювання лише `package*.json`. Тому зміна коду не скасовує кеш `RUN npm ci`.
>
> У `Dockerfile.bad` крок `RUN npm ci` іде після копіювання всього коду. Тому кожна зміна коду встановлює залежності заново. У 3.4 крок `RUN npm ci` триває 0.9 с, а в 3.3 цей крок береться з кешу.
>
> Застосунок має одну залежність. Тому різниця мала: 1.57 с проти 0.38 с. З багатьма залежностями різниця може досягати кількох хвилин.

## Завдання 4. Багатоетапна збірка

Посилання: [Dockerfile.multi](Dockerfile.multi)

```
$ curl http://localhost:8080/
{"token":"54d6a51c","hostname":"af7dcbb39d3e","sand":false}
```

```
$ docker image ls kpz-app
IMAGE            ID             DISK USAGE   CONTENT SIZE   EXTRA
kpz-app:bad      8f43cb4ff39f       1.63GB          402MB        
kpz-app:multi    d321b91f058d        352MB         80.7MB        
kpz-app:single   003608966045       1.63GB          402MB        
```

```
$ docker history kpz-app:multi
IMAGE          CREATED         CREATED BY                                      SIZE      COMMENT
d321b91f058d   3 seconds ago   CMD ["node" "server.js"]                        0B        buildkit.dockerfile.v0
<missing>      3 seconds ago   EXPOSE [5151/tcp]                               0B        buildkit.dockerfile.v0
<missing>      3 seconds ago   COPY /app ./ # buildkit                         5.01MB    buildkit.dockerfile.v0
<missing>      4 seconds ago   WORKDIR /app                                    8.19kB    buildkit.dockerfile.v0
<missing>      11 days ago     CMD ["node"]                                    0B        buildkit.dockerfile.v0
<missing>      11 days ago     ENTRYPOINT ["docker-entrypoint.sh"]             0B        buildkit.dockerfile.v0
<missing>      11 days ago     COPY docker-entrypoint.sh /usr/local/bin/ # …   20.5kB    buildkit.dockerfile.v0
<missing>      11 days ago     RUN /bin/sh -c set -ex   && savedAptMark="$(…   7.33MB    buildkit.dockerfile.v0
<missing>      11 days ago     ENV YARN_VERSION=1.22.22                        0B        buildkit.dockerfile.v0
<missing>      11 days ago     RUN /bin/sh -c ARCH= OPENSSL_ARCH= && dpkgAr…   151MB     buildkit.dockerfile.v0
<missing>      11 days ago     ENV NODE_VERSION=22.24.0                        0B        buildkit.dockerfile.v0
<missing>      11 days ago     RUN /bin/sh -c groupadd --gid 1000 node   &&…   69.6kB    buildkit.dockerfile.v0
<missing>      12 days ago     # debian.sh --arch 'arm64' out/ 'bookworm' '…   108MB     debuerreotype 0.18
```

| Образ | Базовий образ | Розмір |
|---|---|---|
| single | node:22 | 1.63GB (content size 402MB) |
| multi | node:22-slim | 352MB (content size 80.7MB) |

**Що є в single і відсутнє в multi (кожен пункт з підтвердженням).**

| № | Що | Як перевірено |
|---|---|---|
| 1 | Компілятори та інструменти збірки: `gcc`, `g++`, `make`, `git`, `python3` | `which gcc g++ make git python3`. У single команда знаходить усі п'ять програм. У multi команда не знаходить жодної (`exit=1`). |
| 2 | Заголовкові файли dev-бібліотек у `/usr/include` | `ls /usr/include \| wc -l; du -sh /usr/include`. У single каталог має 249 записів і 48M. У multi каталог порожній (4.0K). |
| 3 | Пакети apt з образу buildpack-deps у шарах 592MB, 200MB і 51.6MB | `docker history`. У multi цих шарів немає. Базовий шар debian має 108MB замість 155MB. `dpkg -l \| wc -l` дає 418 рядків у single і 93 рядки в multi. |

<details><summary>Вивід перевірок</summary>

```
$ docker run --rm kpz-app:single sh -c 'which gcc g++ make git python3'
/usr/bin/gcc
/usr/bin/g++
/usr/bin/make
/usr/bin/git
/usr/bin/python3
$ docker run --rm kpz-app:multi sh -c 'which gcc g++ make git python3; echo exit=$?'
exit=1
$ docker run --rm kpz-app:single sh -c 'dpkg -l | wc -l'
418
$ docker run --rm kpz-app:multi sh -c 'dpkg -l | wc -l'
93
$ docker run --rm kpz-app:single sh -c 'ls /usr/include | wc -l; du -sh /usr/include'
249
48M	/usr/include
$ docker run --rm kpz-app:multi sh -c 'ls /usr/include | wc -l; du -sh /usr/include'
0
4.0K	/usr/include
```

</details>

## Завдання 5. Ліміт пам'яті

Ліміт: 56 МБ

| N, МБ | Код завершення |
|---|---|
| ліміт / 2 = 28 | 0 |
| ліміт × 2 = 112 | 137 |

```
$ docker inspect -f 'OOMKilled={{.State.OOMKilled}} Exit={{.State.ExitCode}}' oom
OOMKilled=true Exit=137
```

Пошук максимального N:

| Спроба | N, МБ | Код завершення |
|---|---|---|
| 1 | 50 | 0 |
| 2 | 51 | 0 |
| 3 | 52 | 137 |
| 4 | 53 | 137 |
| 5 | 56 | 137 |

Максимальне N, що завершується з кодом 0: 51 МБ

**Що означає код завершення і як його отримано.**

> Код 0 означає, що процес отримав пам'ять і завершився нормально.
>
> Код 137 дорівнює 128 + 9. Число 9 є номером сигналу SIGKILL. Docker записує код завершення як 128 плюс номер сигналу.
>
> Параметр `--memory-swap=56m` забороняє swap. Пам'ять cgroup контейнера досягає ліміту 56 МБ. Тоді OOM killer ядра надсилає процесу SIGKILL. Python не отримує `MemoryError`, бо ядро зупиняє процес раніше.
>
> `docker inspect` підтверджує причину: `OOMKilled=true Exit=137`.

**Чому максимальне N менше за ліміт, на що витрачається різниця.**

> Ліміт діє на всю пам'ять cgroup контейнера. Масив `bytes` займає лише частину цієї пам'яті.
>
> Інтерпретатор Python з бібліотеками займає близько 10 МБ RSS. Це значення виміряно через `resource.getrusage` у тому самому образі з тим самим лімітом.
>
> Решту різниці займають page cache і службова пам'ять. Page cache містить файли, які читає процес: бінарний файл python, файли `.so` і `.pyc`. Службова пам'ять належить об'єкту `bytes` і алокатору.
>
> Тому масив може займати не більше 51 МБ з 56 МБ.

## Завдання 6. PID 1 і сигнали

**Прогноз часу зупинки.**

| Конфігурація | Прогноз, с |
|---|---|
| А. exec-форма | 10 |
| Б. через shell | 10 |
| В. з `--init` | < 1 |

| Конфігурація | Дерево процесів (`docker top`) | Час зупинки, с | Код завершення |
|---|---|---|---|
| А | `node server.js` (єдиний процес) | 3.14 | 137 |
| Б | `sh -c node server.js` → `node server.js` | 3.16 | 137 |
| В | `/sbin/docker-init -- docker-entrypoint.sh node server.js` → `node server.js` | 0.09 | 143 |

<details><summary>Вивід</summary>

```
### A
PID                 PPID                COMMAND
74173               74150               node server.js
stop: 3.14 s
exit=137
### B
PID                 PPID                COMMAND
74345               74321               sh -c node server.js
74360               74345               node server.js
stop: 3.16 s
exit=137
### C
PID                 PPID                COMMAND
74440               74416               /sbin/docker-init -- docker-entrypoint.sh node server.js
74452               74440               node server.js
stop: 0.09 s
exit=143
```

</details>

> Прогноз був 10 с, а результат 3 с. У цьому середовищі таймаут `docker stop` за замовчуванням дорівнює приблизно 3 с.
>
> Конфігурацію А повторено з `docker stop -t 10 app`. Зупинка тривала 10.14 с. Отже, поведінка та сама: Docker чекає до кінця таймауту, а потім надсилає SIGKILL.

**Пояснення результату А.**

> Процес `node` має PID 1 у контейнері. Тому SIGTERM отримує `node`.
>
> Для більшості процесів дія SIGTERM за замовчуванням є завершенням. Для PID 1 у PID namespace ядро цю дію не застосовує. Ядро ігнорує сигнал, якщо PID 1 не має обробника цього сигналу.
>
> Застосунок не має обробника SIGTERM. Тому `node` продовжує працювати.
>
> Після таймауту Docker надсилає SIGKILL. Процес не може ігнорувати SIGKILL. Тому код завершення дорівнює 137 (128 + 9).

**Пояснення результату Б.**

> Процес `sh` (dash) має PID 1. Процес `node` є дочірнім процесом `sh`. SIGTERM отримує `sh`.
>
> Процес `sh` має PID 1 і не має обробника SIGTERM. Тому ядро ігнорує сигнал. Процес `sh` не пересилає SIGTERM процесу `node`.
>
> Після таймауту Docker надсилає SIGKILL. SIGKILL зупиняє всі процеси контейнера. Код завершення дорівнює 137.
>
> Отже, обгортка `sh -c` додає один процес і не вирішує проблему сигналів.

**Пояснення результату В.**

> З параметром `--init` процес `docker-init` (tini) має PID 1. Процес `docker-init` отримує SIGTERM і пересилає сигнал процесу `node`.
>
> Процес `node` не має PID 1. Тому ядро застосовує дію SIGTERM за замовчуванням і завершує `node`. Номер сигналу SIGTERM дорівнює 15.
>
> Процес `docker-init` завершується з кодом свого дочірнього процесу. Код дорівнює 143 (128 + 15). Контейнер зупиняється за 0.09 с, без очікування таймауту.

## Завдання 7. Публікація в registry

| | |
|---|---|
| Коміт | `af72549` |
| Образ | `ghcr.io/kenzoutenma/kpz-app:af72549` |
| Дайджест | `sha256:c8c539c25c0bb488a405f0589992b38cae04c337f32aa07917b7560d87223565` |
| Посилання на пакет | https://github.com/users/kenzoutenma/packages/container/package/kpz-app |

> Перша спроба `docker push` завершилась помилкою `error from registry: denied`. Шари завантажились, але registry відхилив маніфест. Після нового токена з правом `write:packages` і повторного `docker login` push завершився успішно. Нижче наведено вивід успішної спроби. Рядки `Waiting` прибрано.

```
$ docker tag kpz-app:multi ghcr.io/kenzoutenma/kpz-app:af72549
$ docker push ghcr.io/kenzoutenma/kpz-app:af72549
The push refers to repository [ghcr.io/kenzoutenma/kpz-app]
e8aec582d974: Layer already exists
be72b960c918: Layer already exists
44136fa355b3: Already exists
777dcf939928: Already exists
534dd0450f15: Layer already exists
f7dee4f7bf1d: Layer already exists
8ae3b49e5eec: Layer already exists
faf997e87641: Layer already exists
d3c325e26e1b: Layer already exists
af72549: digest: sha256:c8c539c25c0bb488a405f0589992b38cae04c337f32aa07917b7560d87223565 size: 856
```

| Публікація `demo` | Дайджест |
|---|---|
| перша | `sha256:c8c539c25c0bb488a405f0589992b38cae04c337f32aa07917b7560d87223565` |
| друга | `sha256:944ea6ac1809e603a8ea630269e9c7a7b18510202c990469c1a2c2f66710a973` |

<details><summary>Вивід публікацій demo</summary>

```
$ docker tag kpz-app:multi ghcr.io/kenzoutenma/kpz-app:demo
$ docker push ghcr.io/kenzoutenma/kpz-app:demo
The push refers to repository [ghcr.io/kenzoutenma/kpz-app]
777dcf939928: Already exists
44136fa355b3: Already exists
e8aec582d974: Layer already exists
be72b960c918: Layer already exists
f7dee4f7bf1d: Layer already exists
534dd0450f15: Layer already exists
d3c325e26e1b: Layer already exists
8ae3b49e5eec: Layer already exists
faf997e87641: Layer already exists
demo: digest: sha256:c8c539c25c0bb488a405f0589992b38cae04c337f32aa07917b7560d87223565 size: 856
```

Зміна коду: у `app/server.js` значення поля `sand` змінено з `false` на `true`.

```
$ docker build -q -f Dockerfile.multi -t kpz-app:multi .
sha256:944ea6ac1809e603a8ea630269e9c7a7b18510202c990469c1a2c2f66710a973
$ docker tag kpz-app:multi ghcr.io/kenzoutenma/kpz-app:demo
$ docker push ghcr.io/kenzoutenma/kpz-app:demo
The push refers to repository [ghcr.io/kenzoutenma/kpz-app]
e8aec582d974: Layer already exists
be72b960c918: Layer already exists
44136fa355b3: Already exists
534dd0450f15: Layer already exists
f7dee4f7bf1d: Layer already exists
faf997e87641: Layer already exists
d3c325e26e1b: Layer already exists
e188bd7e0425: Pushed
423e2086fd4f: Pushed
demo: digest: sha256:944ea6ac1809e603a8ea630269e9c7a7b18510202c990469c1a2c2f66710a973 size: 856
```

</details>

```
$ docker rmi ghcr.io/kenzoutenma/kpz-app:af72549 ghcr.io/kenzoutenma/kpz-app:demo
Untagged: ghcr.io/kenzoutenma/kpz-app:af72549
Deleted: sha256:c8c539c25c0bb488a405f0589992b38cae04c337f32aa07917b7560d87223565
Untagged: ghcr.io/kenzoutenma/kpz-app:demo
$ docker pull ghcr.io/kenzoutenma/kpz-app@sha256:c8c539c25c0bb488a405f0589992b38cae04c337f32aa07917b7560d87223565
ghcr.io/kenzoutenma/kpz-app@sha256:c8c539c25c0bb488a405f0589992b38cae04c337f32aa07917b7560d87223565: Pulling from kenzoutenma/kpz-app
8ae3b49e5eec: Pulling fs layer
e8aec582d974: Pulling fs layer
f7dee4f7bf1d: Pulling fs layer
be72b960c918: Pulling fs layer
534dd0450f15: Pulling fs layer
d3c325e26e1b: Pulling fs layer
faf997e87641: Pulling fs layer
f7dee4f7bf1d: Already exists
534dd0450f15: Already exists
d3c325e26e1b: Already exists
44136fa355b3: Already exists
be72b960c918: Already exists
faf997e87641: Already exists
8ae3b49e5eec: Already exists
e8aec582d974: Already exists
8ae3b49e5eec: Pull complete
777dcf939928: Download complete
Digest: sha256:c8c539c25c0bb488a405f0589992b38cae04c337f32aa07917b7560d87223565
Status: Downloaded newer image for ghcr.io/kenzoutenma/kpz-app@sha256:c8c539c25c0bb488a405f0589992b38cae04c337f32aa07917b7560d87223565
ghcr.io/kenzoutenma/kpz-app@sha256:c8c539c25c0bb488a405f0589992b38cae04c337f32aa07917b7560d87223565
```

Перевірка вмісту:

```
$ docker run --rm ghcr.io/kenzoutenma/kpz-app@sha256:c8c539c25c0bb488a405f0589992b38cae04c337f32aa07917b7560d87223565 grep sand server.js
  res.json({ token: process.env.KPZ_DELTA, hostname: os.hostname(), sand: false });
$ docker run --rm ghcr.io/kenzoutenma/kpz-app:demo grep sand server.js
  res.json({ token: process.env.KPZ_DELTA, hostname: os.hostname(), sand: true });
```

**Що отримає користувач за тегом demo і чому таке розгортання не відтворюване.**

> Користувач отримає образ, на який тег `demo` вказує в момент `docker pull`. Зараз це друга версія з дайджестом `944ea6ac…` і полем `sand: true`.
>
> Тег є змінним посиланням на образ. Кожен `docker push` з тим самим тегом переносить тег на новий образ. Перша і друга публікації `demo` мають різні дайджести. Отже, команда `docker pull …:demo` дає різний образ у різний час.
>
> Тому розгортання за тегом `demo` не є відтворюваним. Два сервери, які завантажили образ у різний час, можуть виконувати різний код.
>
> Дайджест є хешем вмісту маніфесту. Дайджест завжди вказує на один і той самий образ. Завантаження за дайджестом `c8c539c2…` повернуло першу версію з полем `sand: false`, хоча тег `demo` вже вказує на другу версію.

---

## Питання, яке лишилось без відповіді

| | |
|---|---|
| Питання | Документація вказує таймаут `docker stop` 10 с. Чому `docker stop` без `-t` чекає близько 3 с? |
| До якого рядка звіту прив'язане | Завдання 6, таблиця вимірів, стовпець «Час зупинки» (3.14 і 3.16 с) |
| Що зроблено, щоб відповісти | Команда `docker inspect -f '{{.Config.StopTimeout}}'` повертає `<nil>`. Отже, контейнер не задає таймаут. Файл `~/.docker/daemon.json` не має параметра `shutdown-timeout`. З `-t 10` зупинка триває 10.14 с. |
| Де зупинились | Не вдалося знайти, де Docker Desktop 4.99 або CLI 29.9 задає таймаут 3 с за замовчуванням. |

## Декларація використання ШІ

| Завдання | ШІ використовувався (так / ні) | Інструмент | Для чого |
|---|---|---|---|
| 0–1 | так | Claude Code | пояснення |
| 2 | так | Claude Code | код застосунку, пояснення |
| 3 | так | Claude Code | Dockerfile.bad, пояснення |
| 4 | так | Claude Code | Dockerfile.multi, пояснення |
| 5 | так | Claude Code | пояснення |
| 6 | так | Claude Code | виміри, пояснення |
| 7 | так | Claude Code | виконання команд, пояснення |
| Текст звіту | так | Claude Code | заповнення бланка |
