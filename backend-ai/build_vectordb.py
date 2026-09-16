import json
import chromadb
from chromadb.utils import embedding_functions

# 1. 한국어 특화 오픈소스 임베딩 모델 불러오기
print("🧠 한국어 AI 모델을 다운로드/로딩 중입니다... (최초 1회만 시간 소요)")
sentence_transformer_ef = embedding_functions.SentenceTransformerEmbeddingFunction(
    model_name="jhgan/ko-sroberta-multitask"
)

# 2. 내 PC에 벡터 DB 창고(폴더) 만들기
# 실행하는 폴더 안에 'my_vector_db'라는 폴더가 생기고 거기에 데이터가 영구 저장됨
client = chromadb.PersistentClient(path="./my_vector_db")

# 3. 데이터를 담을 '컬렉션(테이블)' 생성 (이미 있으면 가져오기)
collection = client.get_or_create_collection(
    name="korean_law_precedents",
    embedding_function=sentence_transformer_ef
)

# 4. JSON 파일 읽어오기 (상세 판례 데이터)
print("📂 JSON 데이터를 읽어오는 중...")
try:
    with open("detailed_prec_data.json", "r", encoding="utf-8") as f:
        data = json.load(f)
except FileNotFoundError:
    print("❌ 'detailed_prec_data.json' 파일을 찾을 수 없습니다. 파일명을 확인해 주세요.")
    exit()

# 5. 데이터 준비 및 벡터 DB에 넣기 (Batch 처리)
# 16,000건을 한 번에 넣으면 컴퓨터가 뻗을 수 있으니 100개씩 쪼개서 넣음
batch_size = 100
total_count = len(data)

print(f"\n🚀 총 {total_count}건의 판례를 벡터 DB에 변환하여 저장합니다. (시간이 꽤 소요됩니다!)")

for i in range(0, total_count, batch_size):
    batch_data = data[i : i + batch_size]
    
    ids = []
    documents = []
    metadatas = []
    
    for item in batch_data:
        # ⭐️ 수정 1: 상세 API의 진짜 이름표인 '판례정보일련번호'로 찾기
        prec_seq = str(item.get('판례정보일련번호', item.get('판례일련번호', '')))
        if not prec_seq:
            continue
            
        case_name = str(item.get('사건명', ''))
        
        # ⭐️ 수정 2: 판결요지가 없으면 판시사항, 그것도 없으면 판례내용(원문) 싹 다 가져오기
        summary = str(item.get('판결요지', ''))
        if not summary or summary == 'None':
            summary = str(item.get('판시사항', ''))
        if not summary or summary == 'None':
            summary = str(item.get('판례내용', '')) # 최후의 보루: 원문 전체
            
        full_text = f"사건명: {case_name}\n내용: {summary}"
        
        # 텍스트가 너무 짧으면 건너뜀
        if len(full_text.strip()) < 10:
            continue
            
        ids.append(prec_seq)
        documents.append(full_text)
        
        metadatas.append({
            "사건명": case_name,
            "선고일자": str(item.get('선고일자', '알수없음'))
        })
    
    # 준비된 데이터를 DB에 밀어넣기
    if ids:
        collection.upsert(
            documents=documents,
            metadatas=metadatas,
            ids=ids
        )
        
    print(f"   진행률: {min(i + batch_size, total_count)} / {total_count} 건 완료...")

print("\n🎉 벡터 DB 구축 완료! 이제 내 컴퓨터가 판례 전문가가 되었습니다.")