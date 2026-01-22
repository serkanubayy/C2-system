# ESKİSİ: FROM node:18-alpine (Bunu sildik)
# YENİSİ: Node.js 22 versiyonunu kullanıyoruz
FROM node:22-alpine

# Çalışma klasörü
WORKDIR /app

# Paket listesini kopyala ve yükle
COPY package.json package-lock.json ./
RUN npm install

# Kodları kopyala
COPY . .

# Vite'ın dışarıya yayın yapması için host ayarı
CMD ["npm", "run", "dev", "--", "--host"]