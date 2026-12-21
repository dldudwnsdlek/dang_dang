from rest_framework.pagination import PageNumberPagination


# region: pagination
class StandardPagination(PageNumberPagination):
    """목록은 ?page=n, 20개씩. 응답은 {count, next, previous, results}"""

    page_size = 20


# endregion
