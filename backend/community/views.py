from django.db import transaction
from django.db.models import Count, Exists, OuterRef
from django.http import Http404
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from common.exceptions import ApiError
from common.permissions import IsOwner

from .models import Like, Report, Review
from .serializers import CommentSerializer, Filters, ReportInput, ReviewRead, ReviewWrite


class ReviewViewSet(viewsets.ModelViewSet):
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]
    serializer_class = ReviewRead
    lookup_value_regex = r"\d+"

    def get_permissions(self):
        if self.request.method in ("GET", "HEAD", "OPTIONS"):
            return [AllowAny()]
        if self.action in ("destroy", "partial_update"):
            return [IsAuthenticated(), IsOwner()]
        return [IsAuthenticated()]

    def get_queryset(self):
        match = dict(user_id=self.request.user.pk, review=OuterRef("pk"))
        qs = (
            Review.objects.filter(hidden=False)
            .select_related("author", "place", "course")
            .annotate(
                comment_count=Count("comments", distinct=True),
                like_count=Count("like", distinct=True),
                liked=Exists(Like.objects.filter(**match)),
                reported=Exists(Report.objects.filter(**match)),
            )
        )
        if self.action == "list":
            params = Filters(data=self.request.query_params)
            params.is_valid(raise_exception=True)
            f = params.validated_data
            if "place" in f:
                qs = qs.filter(place_id=f["place"])
            if "size" in f:
                qs = qs.filter(**{"has_" + f["size"]: True})
            if f["multi"]:
                qs = qs.filter(dog_count__gt=1)
            return qs.order_by(f["ordering"], "-pk")
        return qs

    def get_object(self):
        try:
            return super().get_object()
        except Http404:
            raise ApiError("REVIEW_NOT_FOUND", "공개된 후기를 찾을 수 없어요.", 404)

    @transaction.atomic
    def write(self, request, review=None):
        serializer = ReviewWrite(
            review,
            data=request.data,
            partial=review is not None,
            context=self.get_serializer_context(),
        )
        serializer.is_valid(raise_exception=True)
        saved = serializer.save(author=request.user)
        return Response(
            self.get_serializer(self.get_queryset().get(pk=saved.pk)).data,
            status=200 if review else 201,
        )

    def create(self, request):
        return self.write(request)

    @transaction.atomic
    def partial_update(self, request, pk=None):
        return self.write(request, self.get_object())

    @action(detail=True, methods=["get", "post"])
    def comments(self, request, pk=None):
        review = self.get_object()
        context = self.get_serializer_context()
        if request.method == "POST":
            serializer = CommentSerializer(data=request.data, context=context)
            serializer.is_valid(raise_exception=True)
            serializer.save(author=request.user, review=review)
            return Response(serializer.data, status=201)
        page = self.paginate_queryset(review.comments.select_related("author").order_by("-pk"))
        return self.get_paginated_response(CommentSerializer(page, many=True, context=context).data)

    @action(detail=True, methods=["delete"], url_path=r"comments/(?P<comment_id>\d+)")
    def delete_comment(self, request, pk=None, comment_id=None):
        comment = self.get_object().comments.filter(pk=comment_id).first()
        if not comment:
            raise ApiError("COMMENT_NOT_FOUND", "댓글을 찾을 수 없어요.", 404)
        if comment.author_id != request.user.pk:
            raise ApiError("NOT_OWNER", "작성자만 삭제할 수 있어요.", 403)
        comment.delete()
        return Response(status=204)

    def other_review(self):
        review = self.get_object()
        if review.author_id == self.request.user.pk:
            raise ApiError("SELF_REACTION", "다른 사람이 쓴 후기에서만 이용할 수 있어요.", 403)
        return review

    @action(detail=True, methods=["post", "delete"])
    @transaction.atomic
    def like(self, request, pk=None):
        review = self.other_review()
        params = dict(review=review, user=request.user)
        if request.method == "DELETE":
            Like.objects.filter(**params).delete()
            return Response(status=204)
        _, created = Like.objects.get_or_create(**params)
        if not created:
            raise ApiError("ALREADY_LIKED", "이미 좋아요를 눌렀어요.", 409)
        return Response({"like_count": review.like_count + 1}, status=201)

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def reports(self, request, pk=None):
        review = self.other_review()
        reason = ReportInput(data=request.data)
        reason.is_valid(raise_exception=True)
        _, created = Report.objects.get_or_create(
            review=review, user=request.user, defaults=reason.validated_data
        )
        if not created:
            raise ApiError("ALREADY_REPORTED", "이미 신고한 후기예요.", 409)
        if review.report_set.count() >= 3:
            review.hidden = True
            review.save(update_fields=["hidden"])
        return Response({"reported": True}, status=201)
