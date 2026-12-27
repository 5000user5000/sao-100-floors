"""asset_upload.mjs 的上傳步驟：把檔案以一個 commit 傳到 Hugging Face。一般不必直接執行。

從 stdin 讀 JSON，結果以 JSON 寫到 stdout，進度顯示在 stderr。
登入資料由 huggingface_hub 自己管理，這裡不讀取、不輸出 token。
"""
import json
import sys


def commit(job, api, make_operation):
    """有寫入權限就直接寫進 main；沒有權限（403）就改開 PR。job["revision"] 是已開的 PR，接著傳下一批。"""
    def send(create_pr):
        return api.create_commit(
            repo_id=job["repo"], repo_type="dataset", create_pr=create_pr, revision=job.get("revision"),
            operations=[make_operation(path_in_repo=path, path_or_fileobj=local) for path, local in job["files"]],
            commit_message=job["message"], commit_description=job["description"],
            parent_commit=job["parent"],  # 比對之後如果有別人更新了資產倉，就會失敗，不會蓋掉對方的檔案
        )

    if job.get("revision"):
        send(False)
        return {"pr": job["revision"]}
    if not job["pr"]:
        try:
            return {"revision": send(False).oid}
        except Exception as error:
            if not job.get("allow_pr", True) or getattr(getattr(error, "response", None), "status_code", None) != 403:
                raise
    return {"pr": send(True).pr_url}


def main():
    job = json.loads(sys.stdin.buffer.read())
    try:
        from huggingface_hub import CommitOperationAdd, HfApi, get_token
        if not get_token():
            result = {"error": "login"}
        else:
            # 固定官方網址。不指定的話會跟著環境變數 HF_ENDPOINT，把 token 送到第三方鏡像
            result = commit(job, HfApi(endpoint="https://huggingface.co"), CommitOperationAdd)
    except Exception as error:
        result = {"error": f"{type(error).__name__}: {error}", "status": getattr(getattr(error, "response", None), "status_code", None)}
    print(json.dumps(result))


if __name__ == "__main__":
    main()
